import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { DataSource, In } from 'typeorm';
import { Product } from '../products/entities/product.entity.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrderItem } from './entities/order-item.entity.js';
import { Order } from './entities/order.entity.js';

@Injectable()
export class OrdersService {
  private sqliteWriteQueue: Promise<unknown> = Promise.resolve();

  constructor(private readonly dataSource: DataSource) {}

  private runSerializedOnSqlite<T>(task: () => Promise<T>): Promise<T> {
    const next = this.sqliteWriteQueue.then(task, task);
    this.sqliteWriteQueue = next.then(
      () => undefined,
      () => undefined,
    );
    return next;
  }

  private formatDateStamp(date = new Date()): string {
    const vnTime = new Date(
      date.toLocaleString('en-US', { timeZone: 'Asia/Ho_Chi_Minh' }),
    );
    const yyyy = vnTime.getFullYear();
    const mm = String(vnTime.getMonth() + 1).padStart(2, '0');
    const dd = String(vnTime.getDate()).padStart(2, '0');
    return `${yyyy}${mm}${dd}`;
  }

  private generateOrderSuffix(length = 3): string {
    const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += alphabet[randomInt(0, alphabet.length)];
    }
    return result;
  }

  async createOrder(dto: CreateOrderDto) {
    if (dto.website && dto.website.trim() !== '') {
      throw new BadRequestException('Yêu cầu không hợp lệ.');
    }

    const driverType = this.dataSource?.options?.type;
    const executeOrderTx = () =>
      this.dataSource.transaction(async (manager) => {
        // Gộp các dòng trùng productId (nếu có) và kiểm tra trần số lượng 99/món
        const quantityByProduct = new Map<number, number>();
        for (const item of dto.items) {
          const nextQty =
            (quantityByProduct.get(item.productId) ?? 0) + item.quantity;
          if (nextQty > 99) {
            throw new BadRequestException(
              'Số lượng tối đa cho mỗi món trong một đơn hàng là 99.',
            );
          }
          quantityByProduct.set(item.productId, nextQty);
        }

        const productIds = Array.from(quantityByProduct.keys());
        const products = await manager.find(Product, {
          where: { id: In(productIds) },
        });

        if (products.length !== productIds.length) {
          throw new BadRequestException(
            'Một hoặc nhiều món trong giỏ hàng không tồn tại.',
          );
        }

        const productMap = new Map<number, Product>(
          products.map((p) => [p.id, p]),
        );

        let totalAmount = 0;
        const preparedItems: Array<{
          productId: number;
          productName: string;
          quantity: number;
          unitPrice: number;
          subTotal: number;
        }> = [];

        for (const [productId, quantity] of quantityByProduct.entries()) {
          const product = productMap.get(productId);
          if (!product || !product.isAvailable) {
            throw new BadRequestException(
              `Món "${product?.name ?? productId}" hiện đang tạm ngưng phục vụ.`,
            );
          }
          const unitPrice = Number(product.price);
          const subTotal = unitPrice * quantity;
          totalAmount += subTotal;

          preparedItems.push({
            productId: product.id,
            productName: `${product.name} (${product.weightOrUnit})`,
            quantity,
            unitPrice,
            subTotal,
          });
        }

        // Sinh mã đơn hàng tuần tự theo ngày kèm hậu tố ngẫu nhiên chống đoán mã: DH-YYYYMMDD-XX-ABC
        const dateStamp = this.formatDateStamp();
        const prefix = `DH-${dateStamp}-`;

        // Với PostgreSQL: khóa nguyên tử cấp Transaction theo ngày (chạy ổn định cho cả trăm đơn đồng thời kể cả khi bảng rỗng)
        if (driverType === 'postgres') {
          await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
            prefix,
          ]);
        }

        const orderCodeQuery = manager
          .createQueryBuilder(Order, 'o')
          .where('o.orderCode LIKE :prefix', { prefix: `${prefix}%` })
          .orderBy('o.id', 'DESC');

        if (
          driverType !== 'postgres' &&
          driverType !== 'better-sqlite3' &&
          driverType !== 'sqljs'
        ) {
          orderCodeQuery.setLock('pessimistic_write');
        }

        const latestOrder = await orderCodeQuery.getOne();

        let nextSeq = 1;
        if (latestOrder?.orderCode) {
          const seqPart = latestOrder.orderCode
            .slice(prefix.length)
            .split('-')[0];
          const parsedSeq = Number.parseInt(seqPart, 10);
          if (!Number.isNaN(parsedSeq)) {
            nextSeq = parsedSeq + 1;
          }
        }
        const suffix = this.generateOrderSuffix(3);
        const orderCode = `${prefix}${String(nextSeq).padStart(2, '0')}-${suffix}`;

        const orderEntity = manager.create(Order, {
          orderCode,
          customerName: dto.customerName.trim(),
          customerPhone: dto.customerPhone.trim(),
          shippingAddress: dto.shippingAddress.trim(),
          note: dto.note?.trim() ? dto.note.trim() : null,
          totalAmount,
          contactChannel: dto.contactChannel,
          status: 'PENDING',
        });

        const savedOrder = await manager.save(Order, orderEntity);

        const orderItemEntities = preparedItems.map((item) =>
          manager.create(OrderItem, {
            orderId: savedOrder.id,
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            subTotal: item.subTotal,
          }),
        );

        const savedItems = await manager.save(OrderItem, orderItemEntities);

        return {
          id: savedOrder.id,
          orderCode: savedOrder.orderCode,
          customerName: savedOrder.customerName,
          customerPhone: savedOrder.customerPhone,
          shippingAddress: savedOrder.shippingAddress,
          note: savedOrder.note,
          totalAmount: Number(savedOrder.totalAmount),
          contactChannel: savedOrder.contactChannel,
          status: savedOrder.status,
          createdAt: savedOrder.createdAt,
          items: savedItems.map((item) => ({
            id: item.id,
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
            unitPrice: Number(item.unitPrice),
            subTotal: Number(item.subTotal),
          })),
        };
      });

    if (driverType === 'better-sqlite3' || driverType === 'sqljs') {
      return this.runSerializedOnSqlite(executeOrderTx);
    }

    return executeOrderTx();
  }

  async findByOrderCode(orderCode: string) {
    const order = await this.dataSource.getRepository(Order).findOne({
      where: { orderCode },
      relations: { items: true },
    });
    if (!order) {
      throw new NotFoundException(`Không tìm thấy đơn hàng ${orderCode}.`);
    }
    return order;
  }
}
