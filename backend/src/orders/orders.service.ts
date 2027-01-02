import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { createHash, randomInt } from 'node:crypto';
import { DataSource, In, MoreThan, MoreThanOrEqual } from 'typeorm';
import { type AuditActor, AuditService } from '../audit/audit.service.js';
import { AuditLog } from '../audit/entities/audit-log.entity.js';
import {
  formatVietnamDate,
  normalizeVietnamesePhone,
} from '../common/env-config.util.js';
import { PaymentCode } from '../payments/entities/payment-code.entity.js';
import { PaymentTransaction } from '../payments/entities/payment-transaction.entity.js';
import {
  buildDynamicVietQrUrl,
  generateUniquePaymentCode,
  getPublicBankInfo,
  isUniqueViolationError,
  runSerializedTransaction,
  runWithOrderLock,
} from '../payments/payment-lock.util.js';
import { Product } from '../products/entities/product.entity.js';
import { SettingsService } from '../settings/settings.service.js';
import {
  CompleteRefundDto,
  LookupOrderDto,
  NoShowOrderDto,
  OutOfStockOrderDto,
  UpdateRefundInfoDto,
} from './dto/admin-order.dto.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrderItem } from './entities/order-item.entity.js';
import { OrderStatusHistory } from './entities/order-status-history.entity.js';
import { Order, type OrderStatus } from './entities/order.entity.js';
import {
  HANOI_PROVINCE_NAME,
  isValidHanoiProvince,
  resolveHanoiDistrictAndWard,
} from './hanoi-locations.js';

export const MAX_PENDING_ORDERS_PER_PHONE = 5; // ORD-11
export const MAX_ORDERS_PER_HOUR_PER_IP = 10; // ORD-11
export const DUPLICATE_ORDER_WINDOW_MS = 60 * 1000; // 60 giây (ORD-10)
export const MAX_DELIVERY_DAYS_AHEAD = 14; // ORD-04, ASM-02
export const REFUND_SLA_MS = 24 * 60 * 60 * 1000; // 24 giờ (OOS-07)
const PAID_FEED_OVERLAP_MS = 5 * 1000; // Lùi 5s tránh hụt đơn commit sát ranh giới poll (ADM-07)

function isValidCalendarDate(yyyyMmDd: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(yyyyMmDd)) return false;
  const [y, m, d] = yyyyMmDd.split('-').map((n) => Number.parseInt(n, 10));
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() + 1 === m &&
    dt.getUTCDate() === d
  );
}

function parseVietnamFilterDate(
  raw: string,
  bound: 'start' | 'end',
): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    if (!isValidCalendarDate(trimmed)) return null;
    const suffix = bound === 'start' ? 'T00:00:00.000+07:00' : 'T23:59:59.999+07:00';
    return new Date(`${trimmed}${suffix}`);
  }
  const dt = new Date(trimmed);
  return Number.isNaN(dt.getTime()) ? null : dt;
}

function addCalendarDays(yyyyMmDd: string, days: number): string {
  const [y, m, d] = yyyyMmDd.split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getCustomerStatusDisplay(status: OrderStatus): {
  label: string;
  description: string;
} {
  switch (status) {
    case 'PENDING_PAYMENT':
      return {
        label: 'Chờ thanh toán',
        description: 'Đơn hàng đang chờ quét mã QR chuyển khoản thanh toán.',
      };
    case 'PAID':
      return {
        label: 'Đã thanh toán – Chờ giao',
        description: 'Bếp đã nhận thanh toán và sẽ chuẩn bị giao đúng ngày hẹn.',
      };
    case 'SHIPPED':
      return {
        label: 'Đã ship',
        description: 'Đơn hàng đang trên đường giao tới địa chỉ của bạn.',
      };
    case 'COMPLETED':
      return {
        label: 'Hoàn tất',
        description: 'Đơn hàng đã giao thành công. Cảm ơn bạn đã ủng hộ bếp!',
      };
    case 'OUT_OF_STOCK':
      return {
        label: 'Quán đang liên hệ xử lý do hết hàng',
        description:
          'Rất xin lỗi, có món trong đơn hiện tạm hết. Quán đang liên hệ bạn để hoàn 100% giá trị đơn (gồm phí giao hàng).',
      };
    case 'CANCELLED_REFUNDED':
      return {
        label: 'Đã hoàn tiền',
        description:
          'Đơn hàng đã được huỷ và hoàn lại 100% số tiền đã thanh toán.',
      };
    case 'CANCELLED_UNPAID':
      return {
        label: 'Đơn đã huỷ do quá hạn thanh toán / món hết hàng',
        description: 'Đơn hàng chưa được thanh toán và đã tự động huỷ.',
      };
    case 'NO_SHOW':
      return {
        label: 'Khách không nhận hàng',
        description:
          'Đơn đã kết thúc do không nhận hàng vào ngày hẹn (không hoàn tiền).',
      };
    default:
      return { label: status, description: '' };
  }
}

export interface OrderRequestMeta {
  ip?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly dataSource: DataSource,
    @Optional() private readonly settingsService?: SettingsService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  private generateOrderSuffix(length = 4): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += alphabet[randomInt(0, alphabet.length)];
    }
    return result;
  }

  private buildCartFingerprint(
    lines: Array<{ productId: number; quantity: number; lineNote: string | null }>,
    deliveryDate: string,
    shippingAddress: string,
  ): string {
    const normalized = [...lines]
      .sort(
        (a, b) =>
          a.productId - b.productId ||
          (a.lineNote ?? '').localeCompare(b.lineNote ?? ''),
      )
      .map((l) => `${l.productId}:${l.quantity}:${l.lineNote ?? ''}`)
      .join('|');
    return createHash('sha256')
      .update(`${normalized}::${deliveryDate}::${shippingAddress.toLowerCase()}`)
      .digest('hex');
  }

  private formatCreatedOrderResponse(
    order: Order,
    items: OrderItem[],
    now: Date,
    reused = false,
  ) {
    const showQr =
      order.status === 'PENDING_PAYMENT' && Boolean(order.paymentCode);
    return {
      id: order.id,
      orderCode: order.orderCode,
      customerName: order.customerName,
      customerPhone: order.customerPhone,
      province: order.province,
      district: order.district,
      ward: order.ward,
      addressDetail: order.addressDetail,
      shippingAddress: order.shippingAddress,
      deliveryDate: order.deliveryDate,
      subtotal: Number(order.subtotal),
      shippingFee: Number(order.shippingFee),
      totalAmount: Number(order.totalAmount),
      status: order.status,
      statusReason: order.statusReason,
      paymentCode: order.paymentCode,
      paymentExpiresAt: order.paymentExpiresAt,
      qrReloadCount: order.qrReloadCount,
      qrImageUrl:
        showQr && order.paymentCode
          ? buildDynamicVietQrUrl(Number(order.totalAmount), order.paymentCode)
          : null,
      bankInfo: getPublicBankInfo(),
      serverNow: now.toISOString(),
      reused,
      createdAt: order.createdAt,
      items: items.map((item) => ({
        id: item.id,
        productId: item.productId,
        productName: item.productName,
        unitNote: item.unitNote,
        quantity: item.quantity,
        lineNote: item.lineNote,
        unitPrice: Number(item.unitPrice),
        subTotal: Number(item.subTotal),
      })),
    };
  }

  /**
   * Tạo đơn hàng mới trả trước QR giao tại Hà Nội theo ngày hẹn (ORD-01..14, SHIP-01..04, CONC-11).
   */
  async createOrder(
    dto: CreateOrderDto,
    meta: OrderRequestMeta = {},
    now = new Date(),
  ) {
    if (dto.website && dto.website.trim() !== '') {
      throw new BadRequestException('Yêu cầu không hợp lệ.');
    }

    const cleanName = dto.customerName.trim();
    if (cleanName.length < 2 || cleanName.length > 100 || /^[0-9\s]+$/.test(cleanName)) {
      throw new BadRequestException(
        'Họ tên người nhận không hợp lệ (2–100 ký tự chữ).',
      );
    }

    const normalizedPhone = normalizeVietnamesePhone(dto.customerPhone);
    if (!normalizedPhone) {
      throw new BadRequestException(
        'Số điện thoại không đúng định dạng Việt Nam (10 số bắt đầu bằng 0 hoặc +84).',
      );
    }

    if (!isValidHanoiProvince(dto.province)) {
      throw new BadRequestException(
        'Cửa hàng hiện chỉ hỗ trợ giao hàng trong phạm vi Thành phố Hà Nội.',
      );
    }

    const resolvedLocation = resolveHanoiDistrictAndWard(
      dto.district,
      dto.ward,
    );
    if (!resolvedLocation) {
      throw new BadRequestException(
        'Quận/Huyện hoặc Phường/Xã không thuộc danh sách giao hàng tại Hà Nội.',
      );
    }

    const cleanAddressDetail = dto.addressDetail.trim();
    if (cleanAddressDetail.length < 5 || cleanAddressDetail.length > 200) {
      throw new BadRequestException(
        'Địa chỉ chi tiết phải từ 5 đến 200 ký tự (số nhà, ngõ, tên đường).',
      );
    }

    // Kiểm tra ngày giao theo giờ Việt Nam: ngày lịch hợp lệ, từ ngày mai đến hết +14 ngày, trừ ngày bị chặn (ORD-04, EDGE-27, EDGE-74)
    const todayVN = formatVietnamDate(now);
    const tomorrowVN = addCalendarDays(todayVN, 1);
    const maxDateVN = addCalendarDays(todayVN, MAX_DELIVERY_DAYS_AHEAD);
    const deliveryDate = dto.deliveryDate.trim();

    if (!isValidCalendarDate(deliveryDate)) {
      throw new BadRequestException(
        'Ngày giao hàng không hợp lệ. Vui lòng chọn ngày có thật theo định dạng YYYY-MM-DD.',
      );
    }

    if (deliveryDate < tomorrowVN || deliveryDate > maxDateVN) {
      throw new BadRequestException(
        `Ngày giao hàng chỉ được chọn từ ngày mai (${tomorrowVN}) đến hết ${MAX_DELIVERY_DAYS_AHEAD} ngày tới (${maxDateVN}).`,
      );
    }

    const settings = this.settingsService
      ? await this.settingsService.getStorefrontSettings()
      : {
          shippingFee: 45000,
          paymentTimeoutMinutes: 15,
          blockedDeliveryDates: [] as string[],
        };

    if (settings.blockedDeliveryDates.includes(deliveryDate)) {
      throw new BadRequestException(
        `Ngày ${deliveryDate} là ngày quán ngừng giao hàng. Vui lòng chọn ngày giao khác.`,
      );
    }

    // Chuẩn hoá từng dòng giỏ hàng: giữ riêng các dòng có lineNote khác nhau (CART-02, CART-03)
    const mergedLinesMap = new Map<
      string,
      {
        productId: number;
        quantity: number;
        lineNote: string | null;
        expectedUnitPrice?: number;
      }
    >();
    for (const rawItem of dto.items) {
      const cleanLineNote = rawItem.lineNote?.trim() || null;
      if (cleanLineNote && cleanLineNote.length > 200) {
        throw new BadRequestException(
          'Ghi chú cho từng món không vượt quá 200 ký tự.',
        );
      }
      const lineKey = `${rawItem.productId}::${cleanLineNote ?? ''}`;
      const existing = mergedLinesMap.get(lineKey);
      const nextQty = (existing?.quantity ?? 0) + rawItem.quantity;
      if (!Number.isInteger(nextQty) || nextQty < 1 || nextQty > 99) {
        throw new BadRequestException(
          'Số lượng mỗi dòng món phải là số nguyên từ 1 đến 99.',
        );
      }
      mergedLinesMap.set(lineKey, {
        productId: rawItem.productId,
        quantity: nextQty,
        lineNote: cleanLineNote,
        expectedUnitPrice:
          rawItem.expectedUnitPrice ?? existing?.expectedUnitPrice,
      });
    }

    const normalizedLines = Array.from(mergedLinesMap.values());
    if (normalizedLines.length === 0 || normalizedLines.length > 50) {
      throw new BadRequestException(
        'Giỏ hàng phải có từ 1 đến 50 dòng sản phẩm.',
      );
    }

    const fullShippingAddress = `${cleanAddressDetail}, ${resolvedLocation.ward}, ${resolvedLocation.district}, ${HANOI_PROVINCE_NAME}`;
    const cartFingerprint = this.buildCartFingerprint(
      normalizedLines,
      deliveryDate,
      fullShippingAddress,
    );
    const idempotencyKey = dto.idempotencyKey?.trim() || null;

    const driverType = this.dataSource?.options?.type;
    const isPostgres = driverType === 'postgres';
    // Khoá theo SĐT và IP theo thứ tự xác định trên PostgreSQL để ngăn vượt giới hạn ORD-11 khi gửi song song khác giỏ
    const pgAdvisoryLockKeys = Array.from(
      new Set(
        [
          `order-phone:${normalizedPhone}`,
          meta.ip ? `order-ip:${meta.ip}` : null,
        ].filter((k): k is string => Boolean(k)),
      ),
    ).sort();

    type CreateOrderTxOutcome =
      | {
          kind: 'ok';
          response: ReturnType<OrdersService['formatCreatedOrderResponse']>;
        }
      | { kind: 'oos_expired'; unavailableNames: string[] };

    const checkAndHandleReusablePending = async (
      manager: DataSource['manager'],
      candidate: Order,
    ): Promise<CreateOrderTxOutcome> => {
      let lockedCandidate = candidate;
      if (isPostgres) {
        lockedCandidate =
          (await manager
            .createQueryBuilder(Order, 'o')
            .setLock('pessimistic_write')
            .where('o.id = :id', { id: candidate.id })
            .getOne()) ?? candidate;
      }
      const candidateItems = candidate.items ?? [];

      if (lockedCandidate.status !== 'PENDING_PAYMENT') {
        return {
          kind: 'ok',
          response: this.formatCreatedOrderResponse(
            lockedCandidate,
            candidateItems,
            now,
            true,
          ),
        };
      }

      // Nếu đơn trùng đã quá hạn thanh toán -> tự chốt CANCELLED_UNPAID (PAYMENT_TIMEOUT), không trả QR cũ (EDGE-73)
      if (
        lockedCandidate.paymentExpiresAt &&
        lockedCandidate.paymentExpiresAt.getTime() <= now.getTime()
      ) {
        const updTimeout = await manager
          .createQueryBuilder()
          .update(Order)
          .set({
            status: 'CANCELLED_UNPAID',
            statusReason: 'PAYMENT_TIMEOUT',
          })
          .where('id = :id AND status = :expected', {
            id: lockedCandidate.id,
            expected: 'PENDING_PAYMENT',
          })
          .execute();
        if (updTimeout.affected === 1) {
          await manager
            .createQueryBuilder()
            .update(PaymentCode)
            .set({ status: 'EXPIRED' })
            .where('orderId = :orderId AND status = :active', {
              orderId: lockedCandidate.id,
              active: 'ACTIVE',
            })
            .execute();
          await manager.save(
            OrderStatusHistory,
            manager.create(OrderStatusHistory, {
              orderId: lockedCandidate.id,
              fromStatus: 'PENDING_PAYMENT',
              toStatus: 'CANCELLED_UNPAID',
              actorName: 'Hệ thống',
              actorPhone: null,
              note: 'Quá hạn thanh toán QR (PAYMENT_TIMEOUT).',
            }),
          );
          await this.auditService?.record(
            {
              actor: { name: 'Hệ thống', phone: null },
              action: 'ORDER_PAYMENT_EXPIRED',
              entityType: 'Order',
              entityId: lockedCandidate.id,
              oldValue: { status: 'PENDING_PAYMENT' },
              newValue: {
                status: 'CANCELLED_UNPAID',
                statusReason: 'PAYMENT_TIMEOUT',
              },
              note: `Đơn ${lockedCandidate.orderCode} tự động hết hạn thanh toán.`,
              createdAt: now,
            },
            manager,
          );
          lockedCandidate.status = 'CANCELLED_UNPAID';
          lockedCandidate.statusReason = 'PAYMENT_TIMEOUT';
        }
        return {
          kind: 'ok',
          response: this.formatCreatedOrderResponse(
            lockedCandidate,
            candidateItems,
            now,
            true,
          ),
        };
      }

      const candidateProductIds = Array.from(
        new Set(candidateItems.map((i) => i.productId)),
      );
      const currentProducts =
        candidateProductIds.length > 0
          ? await manager.find(Product, { where: { id: In(candidateProductIds) } })
          : [];
      const currentMap = new Map(currentProducts.map((p) => [p.id, p]));
      const unavailableNames = Array.from(
        new Set(
          candidateItems
            .filter((i) => {
              const p = currentMap.get(i.productId);
              return !p || !p.isAvailable;
            })
            .map((i) => i.productName),
        ),
      );

      if (unavailableNames.length > 0) {
        const updOos = await manager
          .createQueryBuilder()
          .update(Order)
          .set({
            status: 'CANCELLED_UNPAID',
            statusReason: 'ITEM_OUT_OF_STOCK',
          })
          .where('id = :id AND status = :expected', {
            id: lockedCandidate.id,
            expected: 'PENDING_PAYMENT',
          })
          .execute();
        if (updOos.affected === 1) {
          await manager
            .createQueryBuilder()
            .update(PaymentCode)
            .set({ status: 'EXPIRED' })
            .where('orderId = :orderId AND status = :active', {
              orderId: lockedCandidate.id,
              active: 'ACTIVE',
            })
            .execute();
          await manager.save(
            OrderStatusHistory,
            manager.create(OrderStatusHistory, {
              orderId: lockedCandidate.id,
              fromStatus: 'PENDING_PAYMENT',
              toStatus: 'CANCELLED_UNPAID',
              actorName: 'Hệ thống',
              actorPhone: null,
              note: `Huỷ đơn chưa thanh toán do món hết hàng khi gửi lại yêu cầu: ${unavailableNames.join(', ')}.`,
            }),
          );
          await this.auditService?.record(
            {
              actor: { name: 'Hệ thống', phone: null },
              action: 'ORDER_CANCELLED_ITEM_OOS',
              entityType: 'Order',
              entityId: lockedCandidate.id,
              oldValue: { status: 'PENDING_PAYMENT' },
              newValue: {
                status: 'CANCELLED_UNPAID',
                statusReason: 'ITEM_OUT_OF_STOCK',
                unavailableNames,
              },
              note: `Huỷ đơn chờ thanh toán ${lockedCandidate.orderCode} vì món đã hết hàng.`,
              createdAt: now,
            },
            manager,
          );
        }
        return { kind: 'oos_expired', unavailableNames };
      }

      return {
        kind: 'ok',
        response: this.formatCreatedOrderResponse(
          lockedCandidate,
          candidateItems,
          now,
          true,
        ),
      };
    };

    const executeTx = (): Promise<CreateOrderTxOutcome> =>
      runSerializedTransaction(this.dataSource, async (manager) => {
        if (isPostgres) {
          for (const key of pgAdvisoryLockKeys) {
            await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
              key,
            ]);
          }
        }

        // 1. Chống tạo đơn trùng theo idempotencyKey — bắt buộc khớp cùng SĐT + giỏ để chống lộ PII chéo (NFR-15, CONC-11)
        if (idempotencyKey) {
          const existingByIdem = await manager.findOne(Order, {
            where: { idempotencyKey },
            relations: { items: true },
          });
          if (existingByIdem) {
            const existingFp = this.buildCartFingerprint(
              (existingByIdem.items ?? []).map((i) => ({
                productId: i.productId,
                quantity: i.quantity,
                lineNote: i.lineNote,
              })),
              existingByIdem.deliveryDate ?? '',
              existingByIdem.shippingAddress,
            );
            if (
              existingByIdem.customerPhone !== normalizedPhone ||
              existingFp !== cartFingerprint
            ) {
              throw new ConflictException(
                'Mã chống tạo đơn trùng không hợp lệ hoặc đã được sử dụng. Vui lòng thử đặt lại.',
              );
            }
            return checkAndHandleReusablePending(manager, existingByIdem);
          }
        }

        // 2. Chống tạo đơn trùng: cùng SĐT + cùng giỏ trong 60 giây khi đang PENDING_PAYMENT còn hạn (ORD-10, EDGE-25)
        const sixtySecAgo = new Date(now.getTime() - DUPLICATE_ORDER_WINDOW_MS);
        const recentPendingOrders = await manager.find(Order, {
          where: {
            customerPhone: normalizedPhone,
            status: 'PENDING_PAYMENT',
            createdAt: MoreThanOrEqual(sixtySecAgo),
            paymentExpiresAt: MoreThan(now),
          },
          relations: { items: true },
          order: { createdAt: 'DESC', id: 'DESC' },
        });

        for (const candidate of recentPendingOrders) {
          const candidateFp = this.buildCartFingerprint(
            (candidate.items ?? []).map((i) => ({
              productId: i.productId,
              quantity: i.quantity,
              lineNote: i.lineNote,
            })),
            candidate.deliveryDate ?? '',
            candidate.shippingAddress,
          );
          if (candidateFp === cartFingerprint) {
            return checkAndHandleReusablePending(manager, candidate);
          }
        }

        // 3. Giới hạn tần suất: tối đa 5 đơn PENDING_PAYMENT còn hạn / SĐT & 10 đơn / giờ / IP (ORD-11)
        const activePendingCount = await manager.count(Order, {
          where: {
            customerPhone: normalizedPhone,
            status: 'PENDING_PAYMENT',
            paymentExpiresAt: MoreThan(now),
          },
        });
        if (activePendingCount >= MAX_PENDING_ORDERS_PER_PHONE) {
          throw new HttpException(
            `Bạn đang có ${MAX_PENDING_ORDERS_PER_PHONE} đơn chờ thanh toán. Vui lòng hoàn tất thanh toán hoặc chờ đơn cũ hết hạn.`,
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }

        if (meta.ip) {
          const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
          const ipOrderCount = await manager.count(AuditLog, {
            where: {
              ip: meta.ip,
              action: 'ORDER_CREATED',
              entityType: 'Order',
              createdAt: MoreThanOrEqual(oneHourAgo),
            },
          });
          if (ipOrderCount >= MAX_ORDERS_PER_HOUR_PER_IP) {
            throw new HttpException(
              'Bạn đã đặt quá giới hạn 10 đơn trong 1 giờ. Vui lòng thử lại sau.',
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }
        }

        // 4. Tải sản phẩm từ DB, kiểm tra tồn & lệch giá (ORD-06, EDGE-17, EDGE-18)
        const productIds = Array.from(
          new Set(normalizedLines.map((l) => l.productId)),
        );
        const products = await manager.find(Product, {
          where: { id: In(productIds) },
        });
        const productMap = new Map<number, Product>(
          products.map((p) => [p.id, p]),
        );

        const missingOrUnavailable: string[] = [];
        const priceChanges: Array<{
          productId: number;
          productName: string;
          clientPrice: number;
          currentPrice: number;
        }> = [];

        for (const line of normalizedLines) {
          const product = productMap.get(line.productId);
          if (!product) {
            missingOrUnavailable.push(`Món #${line.productId} (không tồn tại)`);
            continue;
          }
          if (!product.isAvailable) {
            missingOrUnavailable.push(product.name);
            continue;
          }
          const dbPrice = Number(product.price);
          if (
            line.expectedUnitPrice !== undefined &&
            line.expectedUnitPrice !== dbPrice
          ) {
            priceChanges.push({
              productId: product.id,
              productName: product.name,
              clientPrice: line.expectedUnitPrice,
              currentPrice: dbPrice,
            });
          }
        }

        if (missingOrUnavailable.length > 0) {
          throw new BadRequestException(
            `Không thể tạo đơn vì các món sau đã tạm hết hoặc không tồn tại: ${Array.from(new Set(missingOrUnavailable)).join(', ')}.`,
          );
        }

        if (priceChanges.length > 0) {
          throw new ConflictException({
            code: 'PRICE_CHANGED',
            message:
              'Giá một số món trong giỏ vừa được bếp cập nhật. Vui lòng xác nhận lại giá mới trước khi đặt hàng.',
            updatedPrices: priceChanges,
          });
        }

        let subtotal = 0;
        const preparedItems: Array<{
          productId: number;
          productName: string;
          unitNote: string | null;
          quantity: number;
          lineNote: string | null;
          unitPrice: number;
          subTotal: number;
        }> = [];

        for (const line of normalizedLines) {
          const product = productMap.get(line.productId)!;
          const unitPrice = Math.round(Number(product.price));
          const subTotal = unitPrice * line.quantity;
          subtotal += subTotal;
          preparedItems.push({
            productId: product.id,
            productName: product.name,
            unitNote: product.unitNote ?? (product.weightOrUnit || null),
            quantity: line.quantity,
            lineNote: line.lineNote,
            unitPrice,
            subTotal,
          });
        }

        const shippingFee = Math.round(Number(settings.shippingFee ?? 45000));
        const totalAmount = subtotal + shippingFee;
        const timeoutMinutes = Math.round(
          Number(settings.paymentTimeoutMinutes ?? 15),
        );
        const paymentExpiresAt = new Date(
          now.getTime() + timeoutMinutes * 60 * 1000,
        );

        // 5. Sinh mã đơn hàng DH-YYYYMMDD-XX-RRRR & mã thanh toán CSPRNG riêng biệt (ORD-13, ORD-22)
        const dateStamp = todayVN.replace(/-/g, '');
        const prefix = `DH-${dateStamp}-`;

        if (isPostgres) {
          await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
            prefix,
          ]);
        }

        const latestOrder = await manager
          .createQueryBuilder(Order, 'o')
          .where('o.orderCode LIKE :prefix', { prefix: `${prefix}%` })
          .orderBy('o.id', 'DESC')
          .getOne();

        let nextSeq = 1;
        if (latestOrder?.orderCode) {
          const seqPart = latestOrder.orderCode.slice(prefix.length).split('-')[0];
          const parsedSeq = Number.parseInt(seqPart, 10);
          if (!Number.isNaN(parsedSeq)) {
            nextSeq = parsedSeq + 1;
          }
        }
        const orderCode = `${prefix}${String(nextSeq).padStart(2, '0')}-${this.generateOrderSuffix(4)}`;
        const paymentCode = generateUniquePaymentCode();

        const savedOrder = await manager.save(
          Order,
          manager.create(Order, {
            orderCode,
            customerName: cleanName,
            customerPhone: normalizedPhone,
            province: HANOI_PROVINCE_NAME,
            district: resolvedLocation.district,
            ward: resolvedLocation.ward,
            addressDetail: cleanAddressDetail,
            shippingAddress: fullShippingAddress,
            deliveryDate,
            note: null,
            subtotal,
            shippingFee,
            totalAmount,
            contactChannel: 'DIRECT',
            status: 'PENDING_PAYMENT',
            statusReason: null,
            paymentCode,
            paymentExpiresAt,
            qrReloadCount: 0,
            idempotencyKey,
            paidAt: null,
            createdAt: now,
          }),
        );

        const savedItems = await manager.save(
          OrderItem,
          preparedItems.map((item) =>
            manager.create(OrderItem, {
              orderId: savedOrder.id,
              productId: item.productId,
              productName: item.productName,
              unitNote: item.unitNote,
              quantity: item.quantity,
              lineNote: item.lineNote,
              unitPrice: item.unitPrice,
              subTotal: item.subTotal,
            }),
          ),
        );

        await manager.save(
          PaymentCode,
          manager.create(PaymentCode, {
            orderId: savedOrder.id,
            code: paymentCode,
            attemptNo: 1,
            amount: totalAmount,
            expiresAt: paymentExpiresAt,
            status: 'ACTIVE',
            createdAt: now,
            supersededAt: null,
            paidAt: null,
          }),
        );

        await manager.save(
          OrderStatusHistory,
          manager.create(OrderStatusHistory, {
            orderId: savedOrder.id,
            fromStatus: null,
            toStatus: 'PENDING_PAYMENT',
            actorName: cleanName,
            actorPhone: normalizedPhone,
            note: `Tạo đơn giao ngày ${deliveryDate} (tổng ${totalAmount.toLocaleString('vi-VN')}đ gồm ship ${shippingFee.toLocaleString('vi-VN')}đ).`,
          }),
        );

        await this.auditService?.record(
          {
            actor: {
              name: cleanName,
              phone: normalizedPhone,
              ip: meta.ip,
              userAgent: meta.userAgent,
            },
            action: 'ORDER_CREATED',
            entityType: 'Order',
            entityId: savedOrder.id,
            newValue: {
              orderCode,
              deliveryDate,
              subtotal,
              shippingFee,
              totalAmount,
              itemCount: savedItems.length,
            },
            note: `Tạo đơn mới ${orderCode}.`,
            createdAt: now,
          },
          manager,
        );

        return {
          kind: 'ok',
          response: this.formatCreatedOrderResponse(savedOrder, savedItems, now, false),
        };
      });

    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const outcome = await executeTx();
        if (outcome.kind === 'oos_expired') {
          throw new BadRequestException(
            `Không thể tiếp tục đơn vì các món sau vừa hết hàng: ${outcome.unavailableNames.join(', ')}. Vui lòng cập nhật giỏ hàng và đặt lại.`,
          );
        }
        return outcome.response;
      } catch (err) {
        if (attempt < 3 && isUniqueViolationError(err)) {
          continue;
        }
        throw err;
      }
    }
    throw new ConflictException(
      'Không thể tạo đơn lúc này do xung đột dữ liệu. Vui lòng thử lại.',
    );
  }

  /**
   * Tra cứu đơn công khai cho khách bằng mã đơn + SĐT (LOOK-01..05, EDGE-70).
   */
  async lookupPublicOrder(dto: LookupOrderDto) {
    const cleanCode = dto.orderCode.trim().toUpperCase();
    const normalizedPhone = normalizeVietnamesePhone(dto.phone);
    if (!cleanCode || !normalizedPhone) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }

    const order = await this.dataSource.getRepository(Order).findOne({
      where: {
        orderCode: cleanCode,
        customerPhone: normalizedPhone,
      },
      relations: { items: true },
    });

    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }

    const histories = await this.dataSource
      .getRepository(OrderStatusHistory)
      .find({
        where: { orderId: order.id },
        order: { createdAt: 'ASC', id: 'ASC' },
      });

    const settings = this.settingsService
      ? await this.settingsService.getStorefrontSettings()
      : null;

    const statusInfo = getCustomerStatusDisplay(order.status);

    return {
      orderCode: order.orderCode,
      status: order.status,
      statusReason: order.statusReason,
      statusLabel: statusInfo.label,
      statusDescription: statusInfo.description,
      deliveryDate: order.deliveryDate,
      shippingAddress: order.shippingAddress,
      subtotal: Number(order.subtotal),
      shippingFee: Number(order.shippingFee),
      totalAmount: Number(order.totalAmount),
      paidAt: order.paidAt,
      refundedAt: order.refundedAt,
      noShowReason: order.status === 'NO_SHOW' ? order.noShowReason : null,
      createdAt: order.createdAt,
      items: (order.items ?? []).map((item) => ({
        productName: item.productName,
        unitNote: item.unitNote,
        quantity: item.quantity,
        lineNote: item.lineNote,
        unitPrice: Number(item.unitPrice),
        subTotal: Number(item.subTotal),
      })),
      // Timeline rút gọn: ẩn SĐT admin và ghi chú nội bộ (LOOK-02, NFR-15)
      timeline: histories.map((h) => ({
        status: h.toStatus,
        label: getCustomerStatusDisplay(h.toStatus as OrderStatus).label,
        createdAt: h.createdAt,
      })),
      support: {
        brandName: settings?.brandName ?? 'OmniShop',
        hotline: settings?.hotline ?? '',
        zaloPhone: settings?.zaloPhone ?? '',
      },
    };
  }

  async findByOrderCode(orderCode: string) {
    const cleanCode = orderCode.trim().toUpperCase();
    const order = await this.dataSource.getRepository(Order).findOne({
      where: { orderCode: cleanCode },
      relations: { items: true },
    });
    if (!order) {
      throw new NotFoundException(`Không tìm thấy đơn hàng ${cleanCode}.`);
    }
    return order;
  }

  // ============================================================================
  // QUẢN TRỊ ĐƠN HÀNG ADMIN (ADM-01..11, OOS-01..12, SHIP-05..06, CONC-02/03/12)
  // ============================================================================

  async listAdminOrders(query: {
    status?: string;
    q?: string;
    deliveryDate?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const now = Date.now();

    const qb = this.dataSource
      .getRepository(Order)
      .createQueryBuilder('o')
      .leftJoinAndSelect('o.items', 'items')
      .orderBy('o.createdAt', 'DESC')
      .addOrderBy('o.id', 'DESC');

    if (query.status?.trim() && query.status !== 'ALL') {
      qb.andWhere('o.status = :status', { status: query.status.trim() });
    }
    if (query.deliveryDate?.trim()) {
      qb.andWhere('o.deliveryDate = :deliveryDate', {
        deliveryDate: query.deliveryDate.trim(),
      });
    }
    if (query.q?.trim()) {
      const pattern = `%${query.q.trim().toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(o.orderCode) LIKE :q OR LOWER(o.customerPhone) LIKE :q OR LOWER(o.customerName) LIKE :q)',
        { q: pattern },
      );
    }
    if (query.from?.trim()) {
      const fromDate = parseVietnamFilterDate(query.from, 'start');
      if (fromDate) {
        qb.andWhere('o.createdAt >= :fromDate', { fromDate });
      }
    }
    if (query.to?.trim()) {
      const toDate = parseVietnamFilterDate(query.to, 'end');
      if (toDate) {
        qb.andWhere('o.createdAt <= :toDate', { toDate });
      }
    }

    const [rows, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    const oosOrderIds = rows
      .filter((o) => o.status === 'OUT_OF_STOCK')
      .map((o) => o.id);
    const oosMarkedAtMap = new Map<number, Date>();
    if (oosOrderIds.length > 0) {
      const oosHistories = await this.dataSource
        .getRepository(OrderStatusHistory)
        .find({
          where: { orderId: In(oosOrderIds), toStatus: 'OUT_OF_STOCK' },
          order: { createdAt: 'ASC', id: 'ASC' },
        });
      for (const h of oosHistories) {
        if (!oosMarkedAtMap.has(h.orderId)) {
          oosMarkedAtMap.set(h.orderId, h.createdAt);
        }
      }
    }

    return {
      items: rows.map((o) => {
        const oosMarkedAt =
          oosMarkedAtMap.get(o.id) ?? o.updatedAt ?? o.createdAt;
        return {
          id: o.id,
          orderCode: o.orderCode,
          customerName: o.customerName,
          customerPhone: o.customerPhone,
          deliveryDate: o.deliveryDate,
          subtotal: Number(o.subtotal),
          shippingFee: Number(o.shippingFee),
          totalAmount: Number(o.totalAmount),
          status: o.status,
          statusReason: o.statusReason,
          itemCount: (o.items ?? []).reduce((s, i) => s + i.quantity, 0),
          paidAt: o.paidAt,
          createdAt: o.createdAt,
          updatedAt: o.updatedAt,
          isRefundOverdue24h:
            o.status === 'OUT_OF_STOCK' &&
            now - oosMarkedAt.getTime() > REFUND_SLA_MS,
        };
      }),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  /**
   * Polling nhẹ cho chuông âm thanh đơn PAID mới (ADM-07, ADM-08) — đi qua @SkipIdleTouch().
   */
  async getAdminPaidFeed(sinceIso?: string) {
    const orderRepo = this.dataSource.getRepository(Order);
    const txRepo = this.dataSource.getRepository(PaymentTransaction);

    const qb = orderRepo
      .createQueryBuilder('o')
      .where('o.status = :status AND o.paidAt IS NOT NULL', { status: 'PAID' })
      .orderBy('o.paidAt', 'DESC')
      .take(30);

    if (sinceIso?.trim()) {
      const sinceDate = new Date(sinceIso);
      if (!Number.isNaN(sinceDate.getTime())) {
        // Lùi 5 giây để không bỏ sót đơn vừa commit sát ranh giới poll (MVCC); client khử trùng theo order id (ADM-07).
        const effectiveSince = new Date(
          sinceDate.getTime() - PAID_FEED_OVERLAP_MS,
        );
        qb.andWhere('o.paidAt >= :effectiveSince', { effectiveSince });
      }
    }

    const [recentPaid, paidCount, outOfStockCount, unmatchedCount] =
      await Promise.all([
        qb.getMany(),
        orderRepo.count({ where: { status: 'PAID' } }),
        orderRepo.count({ where: { status: 'OUT_OF_STOCK' } }),
        txRepo
          .createQueryBuilder('tx')
          .where('tx.status = :s AND tx.handledAt IS NULL', { s: 'UNMATCHED' })
          .getCount(),
      ]);

    return {
      serverNow: new Date().toISOString(),
      counts: {
        paid: paidCount,
        outOfStock: outOfStockCount,
        unmatchedUnhandled: unmatchedCount,
      },
      newPaidOrders: recentPaid.map((o) => ({
        id: o.id,
        orderCode: o.orderCode,
        customerName: o.customerName,
        totalAmount: Number(o.totalAmount),
        deliveryDate: o.deliveryDate,
        paidAt: o.paidAt,
      })),
    };
  }

  async getAdminOrderDetail(id: number) {
    const order = await this.dataSource.getRepository(Order).findOne({
      where: { id },
      relations: { items: true },
    });
    if (!order) {
      throw new NotFoundException(`Không tìm thấy đơn hàng #${id}.`);
    }

    const [paymentCodes, paymentTransactions, statusHistories] =
      await Promise.all([
        this.dataSource.getRepository(PaymentCode).find({
          where: { orderId: order.id },
          order: { attemptNo: 'ASC', id: 'ASC' },
        }),
        this.dataSource.getRepository(PaymentTransaction).find({
          where: { orderId: order.id },
          order: { receivedAt: 'DESC', id: 'DESC' },
        }),
        this.dataSource.getRepository(OrderStatusHistory).find({
          where: { orderId: order.id },
          order: { createdAt: 'ASC', id: 'ASC' },
        }),
      ]);

    const oosMarkedAt =
      statusHistories.find((h) => h.toStatus === 'OUT_OF_STOCK')?.createdAt ??
      order.updatedAt ??
      order.createdAt;
    const isRefundOverdue24h =
      order.status === 'OUT_OF_STOCK' &&
      Date.now() - oosMarkedAt.getTime() > REFUND_SLA_MS;

    return {
      ...order,
      subtotal: Number(order.subtotal),
      shippingFee: Number(order.shippingFee),
      totalAmount: Number(order.totalAmount),
      isRefundOverdue24h,
      items: (order.items ?? []).map((item) => ({
        ...item,
        unitPrice: Number(item.unitPrice),
        subTotal: Number(item.subTotal),
      })),
      paymentCodes: paymentCodes.map((pc) => ({
        ...pc,
        amount: Number(pc.amount),
      })),
      paymentTransactions: paymentTransactions.map((tx) => ({
        id: tx.id,
        gateway: tx.gateway,
        gatewayTransactionId: tx.gatewayTransactionId,
        amount: Number(tx.amount),
        content: tx.content,
        status: tx.status,
        unmatchedReason: tx.unmatchedReason,
        receivedAt: tx.receivedAt,
        handledAt: tx.handledAt,
        handledNote: tx.handledNote,
      })),
      statusHistories,
    };
  }

  /**
   * Chuyển PAID -> SHIPPED (bảng 4.3, ADM-05, CONC-03).
   */
  async markShipped(
    id: number,
    note: string | undefined,
    actor: AuditActor,
    now = new Date(),
  ) {
    return runWithOrderLock(this.dataSource, id, async (manager, order) => {
      if (!order) {
        throw new NotFoundException(`Không tìm thấy đơn hàng #${id}.`);
      }
      if (order.status !== 'PAID') {
        throw new ConflictException(
          `Không thể chuyển sang "Đã ship" từ trạng thái hiện tại (${order.status}).`,
        );
      }

      const upd = await manager
        .createQueryBuilder()
        .update(Order)
        .set({ status: 'SHIPPED' })
        .where('id = :id AND status = :expected', { id, expected: 'PAID' })
        .execute();

      if (upd.affected !== 1) {
        throw new ConflictException(
          'Trạng thái đơn vừa được quản trị viên khác thay đổi.',
        );
      }

      const cleanNote = note?.trim() || 'Quán đã bàn giao đơn cho giao hàng.';
      await manager.save(
        OrderStatusHistory,
        manager.create(OrderStatusHistory, {
          orderId: id,
          fromStatus: 'PAID',
          toStatus: 'SHIPPED',
          actorName: actor.name,
          actorPhone: actor.phone ?? null,
          note: cleanNote,
        }),
      );
      await this.auditService?.record(
        {
          actor,
          action: 'ORDER_MARKED_SHIPPED',
          entityType: 'Order',
          entityId: id,
          oldValue: { status: 'PAID' },
          newValue: { status: 'SHIPPED' },
          note: cleanNote,
          createdAt: now,
        },
        manager,
      );
      return { id, orderCode: order.orderCode, status: 'SHIPPED' as const };
    });
  }

  /**
   * Chuyển SHIPPED -> COMPLETED (bảng 4.3, ADM-05, CONC-03).
   */
  async markCompleted(
    id: number,
    note: string | undefined,
    actor: AuditActor,
    now = new Date(),
  ) {
    return runWithOrderLock(this.dataSource, id, async (manager, order) => {
      if (!order) {
        throw new NotFoundException(`Không tìm thấy đơn hàng #${id}.`);
      }
      if (order.status !== 'SHIPPED') {
        throw new ConflictException(
          `Không thể chuyển sang "Hoàn tất" từ trạng thái hiện tại (${order.status}). Chỉ áp dụng cho đơn đã ship.`,
        );
      }

      const upd = await manager
        .createQueryBuilder()
        .update(Order)
        .set({ status: 'COMPLETED' })
        .where('id = :id AND status = :expected', { id, expected: 'SHIPPED' })
        .execute();

      if (upd.affected !== 1) {
        throw new ConflictException(
          'Trạng thái đơn vừa được quản trị viên khác thay đổi.',
        );
      }

      const cleanNote = note?.trim() || 'Khách đã nhận hàng thành công.';
      await manager.save(
        OrderStatusHistory,
        manager.create(OrderStatusHistory, {
          orderId: id,
          fromStatus: 'SHIPPED',
          toStatus: 'COMPLETED',
          actorName: actor.name,
          actorPhone: actor.phone ?? null,
          note: cleanNote,
        }),
      );
      await this.auditService?.record(
        {
          actor,
          action: 'ORDER_MARKED_COMPLETED',
          entityType: 'Order',
          entityId: id,
          oldValue: { status: 'SHIPPED' },
          newValue: { status: 'COMPLETED' },
          note: cleanNote,
          createdAt: now,
        },
        manager,
      );
      return { id, orderCode: order.orderCode, status: 'COMPLETED' as const };
    });
  }

  /**
   * Đánh dấu hết hàng sau thanh toán: chỉ từ PAID -> OUT_OF_STOCK (OOS-01..02, OOS-12, EDGE-38..39).
   */
  async markOutOfStock(
    id: number,
    dto: OutOfStockOrderDto,
    actor: AuditActor,
    now = new Date(),
  ) {
    return runWithOrderLock(this.dataSource, id, async (manager, order) => {
      if (!order) {
        throw new NotFoundException(`Không tìm thấy đơn hàng #${id}.`);
      }
      if (order.status !== 'PAID') {
        throw new ConflictException(
          `Nút "Hết hàng" chỉ áp dụng cho đơn Đã thanh toán – Chờ giao (trạng thái hiện tại: ${order.status}).`,
        );
      }

      const upd = await manager
        .createQueryBuilder()
        .update(Order)
        .set({ status: 'OUT_OF_STOCK' })
        .where('id = :id AND status = :expected', { id, expected: 'PAID' })
        .execute();

      if (upd.affected !== 1) {
        throw new ConflictException(
          'Trạng thái đơn vừa được quản trị viên khác thay đổi.',
        );
      }

      // OOS-12: Lối tắt tắt món tương ứng trên thực đơn kèm audit
      const disabledIds: number[] = [];
      if (Array.isArray(dto.disableProductIds) && dto.disableProductIds.length > 0) {
        const products = await manager.find(Product, {
          where: { id: In(dto.disableProductIds) },
        });
        for (const prod of products) {
          if (prod.isAvailable) {
            await manager.update(Product, { id: prod.id }, { isAvailable: false });
            disabledIds.push(prod.id);
            await this.auditService?.record(
              {
                actor,
                action: 'PRODUCT_AVAILABILITY_CHANGED',
                entityType: 'Product',
                entityId: prod.id,
                oldValue: { isAvailable: true },
                newValue: { isAvailable: false },
                note: `Tắt còn hàng "${prod.name}" khi đánh dấu hết hàng đơn ${order.orderCode}.`,
                createdAt: now,
              },
              manager,
            );
          }
        }
      }

      const cleanNote =
        dto.note?.trim() || 'Đánh dấu hết hàng sau thanh toán — chờ liên hệ hoàn 100%.';
      await manager.save(
        OrderStatusHistory,
        manager.create(OrderStatusHistory, {
          orderId: id,
          fromStatus: 'PAID',
          toStatus: 'OUT_OF_STOCK',
          actorName: actor.name,
          actorPhone: actor.phone ?? null,
          note: cleanNote,
        }),
      );
      await this.auditService?.record(
        {
          actor,
          action: 'ORDER_MARKED_OUT_OF_STOCK',
          entityType: 'Order',
          entityId: id,
          oldValue: { status: 'PAID' },
          newValue: { status: 'OUT_OF_STOCK', disabledProductIds: disabledIds },
          note: cleanNote,
          createdAt: now,
        },
        manager,
      );

      return {
        id,
        orderCode: order.orderCode,
        status: 'OUT_OF_STOCK' as const,
        disabledProductIds: disabledIds,
      };
    });
  }

  /**
   * Lưu thông tin STK nhận hoàn hoặc ghi chú gọi khách (OOS-05, OOS-08, OOS-11, CONC-12, EDGE-41).
   * Đơn giữ nguyên OUT_OF_STOCK nếu chưa liên hệ được khách.
   */
  async updateRefundInfo(
    id: number,
    dto: UpdateRefundInfoDto,
    actor: AuditActor,
    now = new Date(),
  ) {
    return runWithOrderLock(this.dataSource, id, async (manager, order) => {
      if (!order) {
        throw new NotFoundException(`Không tìm thấy đơn hàng #${id}.`);
      }
      if (order.status !== 'OUT_OF_STOCK') {
        throw new ConflictException(
          'Chỉ cập nhật thông tin hoàn tiền khi đơn đang ở trạng thái Hết hàng – chờ xử lý.',
        );
      }

      const oldRefund = {
        refundBankName: order.refundBankName,
        refundBankAccountNumber: order.refundBankAccountNumber,
        refundBankAccountName: order.refundBankAccountName,
      };

      const nextBankName =
        dto.refundBankName !== undefined
          ? dto.refundBankName.trim() || null
          : order.refundBankName;
      const nextAccNumber =
        dto.refundBankAccountNumber !== undefined
          ? dto.refundBankAccountNumber.trim() || null
          : order.refundBankAccountNumber;
      const nextAccName =
        dto.refundBankAccountName !== undefined
          ? dto.refundBankAccountName.trim() || null
          : order.refundBankAccountName;

      await manager.update(
        Order,
        { id },
        {
          refundBankName: nextBankName,
          refundBankAccountNumber: nextAccNumber,
          refundBankAccountName: nextAccName,
        },
      );

      const noteParts: string[] = [];
      if (dto.callNote?.trim()) {
        noteParts.push(dto.callNote.trim());
      }
      if (nextBankName || nextAccNumber || nextAccName) {
        noteParts.push(
          `Cập nhật STK nhận hoàn: ${nextBankName ?? '—'} · ${nextAccNumber ?? '—'} · ${nextAccName ?? '—'}.`,
        );
      }
      const timelineNote =
        noteParts.join(' | ') || 'Cập nhật thông tin xử lý hết hàng.';

      await manager.save(
        OrderStatusHistory,
        manager.create(OrderStatusHistory, {
          orderId: id,
          fromStatus: 'OUT_OF_STOCK',
          toStatus: 'OUT_OF_STOCK',
          actorName: actor.name,
          actorPhone: actor.phone ?? null,
          note: timelineNote,
        }),
      );

      await this.auditService?.record(
        {
          actor,
          action: 'ORDER_REFUND_INFO_UPDATED',
          entityType: 'Order',
          entityId: id,
          oldValue: oldRefund,
          newValue: {
            refundBankName: nextBankName,
            refundBankAccountNumber: nextAccNumber,
            refundBankAccountName: nextAccName,
          },
          note: timelineNote,
          createdAt: now,
        },
        manager,
      );

      return {
        id,
        orderCode: order.orderCode,
        status: 'OUT_OF_STOCK' as const,
        refundBankName: nextBankName,
        refundBankAccountNumber: nextAccNumber,
        refundBankAccountName: nextAccName,
      };
    });
  }

  /**
   * Đánh dấu đã hoàn tiền 100% (OUT_OF_STOCK -> CANCELLED_REFUNDED) — bắt buộc đủ 3 trường STK (OOS-04..06, CONC-12, EDGE-40, EDGE-83).
   */
  async markRefundCompleted(
    id: number,
    dto: CompleteRefundDto,
    actor: AuditActor,
    now = new Date(),
  ) {
    return runWithOrderLock(this.dataSource, id, async (manager, order) => {
      if (!order) {
        throw new NotFoundException(`Không tìm thấy đơn hàng #${id}.`);
      }
      if (order.status !== 'OUT_OF_STOCK') {
        throw new ConflictException(
          `Không thể đánh dấu "Đã hoàn tiền" từ trạng thái hiện tại (${order.status}).`,
        );
      }

      if (
        !order.refundBankName?.trim() ||
        !order.refundBankAccountNumber?.trim() ||
        !order.refundBankAccountName?.trim()
      ) {
        throw new BadRequestException(
          'Vui lòng nhập đầy đủ Tên ngân hàng, Số tài khoản và Tên chủ tài khoản nhận hoàn trước khi xác nhận Đã hoàn tiền.',
        );
      }

      const txRef = dto.refundTransactionRef?.trim() || null;
      const upd = await manager
        .createQueryBuilder()
        .update(Order)
        .set({
          status: 'CANCELLED_REFUNDED',
          refundedAt: now,
          refundTransactionRef: txRef,
        })
        .where('id = :id AND status = :expected AND refundedAt IS NULL', {
          id,
          expected: 'OUT_OF_STOCK',
        })
        .execute();

      if (upd.affected !== 1) {
        throw new ConflictException(
          'Đơn hàng đã được đánh dấu hoàn tiền trước đó.',
        );
      }

      const cleanNote =
        dto.note?.trim() ||
        `Đã chuyển khoản hoàn 100% (${Number(order.totalAmount).toLocaleString('vi-VN')}đ)${txRef ? ` — mã GD: ${txRef}` : ''}.`;

      await manager.save(
        OrderStatusHistory,
        manager.create(OrderStatusHistory, {
          orderId: id,
          fromStatus: 'OUT_OF_STOCK',
          toStatus: 'CANCELLED_REFUNDED',
          actorName: actor.name,
          actorPhone: actor.phone ?? null,
          note: cleanNote,
        }),
      );

      await this.auditService?.record(
        {
          actor,
          action: 'ORDER_REFUNDED',
          entityType: 'Order',
          entityId: id,
          oldValue: { status: 'OUT_OF_STOCK', refundedAt: null },
          newValue: {
            status: 'CANCELLED_REFUNDED',
            refundedAt: now,
            refundAmount: Number(order.totalAmount),
            refundTransactionRef: txRef,
          },
          note: cleanNote,
          createdAt: now,
        },
        manager,
      );

      return {
        id,
        orderCode: order.orderCode,
        status: 'CANCELLED_REFUNDED' as const,
        refundedAt: now,
        refundAmount: Number(order.totalAmount),
        refundTransactionRef: txRef,
      };
    });
  }

  /**
   * Đánh dấu khách không nhận hàng (PAID hoặc SHIPPED -> NO_SHOW, không hoàn tiền).
   * Chỉ cho phép từ ngày giao trở đi theo giờ Việt Nam (SHIP-05..06, EDGE-44..45, AT-14).
   */
  async markNoShow(
    id: number,
    dto: NoShowOrderDto,
    actor: AuditActor,
    now = new Date(),
  ) {
    return runWithOrderLock(this.dataSource, id, async (manager, order) => {
      if (!order) {
        throw new NotFoundException(`Không tìm thấy đơn hàng #${id}.`);
      }
      if (order.status !== 'PAID' && order.status !== 'SHIPPED') {
        throw new ConflictException(
          `Không thể đánh dấu "Khách không nhận hàng" từ trạng thái hiện tại (${order.status}).`,
        );
      }

      const todayVN = formatVietnamDate(now);
      if (order.deliveryDate && todayVN < order.deliveryDate) {
        throw new ConflictException(
          `Chỉ được đánh dấu "Khách không nhận hàng" từ ngày giao hẹn (${order.deliveryDate}) trở đi (hôm nay: ${todayVN}).`,
        );
      }

      const reason = dto.reason.trim();
      const prevStatus = order.status;
      const upd = await manager
        .createQueryBuilder()
        .update(Order)
        .set({
          status: 'NO_SHOW',
          noShowReason: reason,
        })
        .where('id = :id AND status = :expected', { id, expected: prevStatus })
        .execute();

      if (upd.affected !== 1) {
        throw new ConflictException(
          'Trạng thái đơn vừa được quản trị viên khác thay đổi.',
        );
      }

      await manager.save(
        OrderStatusHistory,
        manager.create(OrderStatusHistory, {
          orderId: id,
          fromStatus: prevStatus,
          toStatus: 'NO_SHOW',
          actorName: actor.name,
          actorPhone: actor.phone ?? null,
          note: `Khách không nhận hàng (không hoàn tiền): ${reason}`,
        }),
      );

      await this.auditService?.record(
        {
          actor,
          action: 'ORDER_MARKED_NO_SHOW',
          entityType: 'Order',
          entityId: id,
          oldValue: { status: prevStatus },
          newValue: { status: 'NO_SHOW', noShowReason: reason },
          note: `Đánh dấu NO_SHOW đơn ${order.orderCode}: ${reason}`,
          createdAt: now,
        },
        manager,
      );

      return {
        id,
        orderCode: order.orderCode,
        status: 'NO_SHOW' as const,
        noShowReason: reason,
      };
    });
  }
}
