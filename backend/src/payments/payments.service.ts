import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { DataSource, In, LessThan } from 'typeorm';
import { type AuditActor, AuditService } from '../audit/audit.service.js';
import { getPaymentGatewayEnvConfig } from '../common/env-config.util.js';
import { OrderItem } from '../orders/entities/order-item.entity.js';
import { OrderStatusHistory } from '../orders/entities/order-status-history.entity.js';
import { Order } from '../orders/entities/order.entity.js';
import { Product } from '../products/entities/product.entity.js';
import { SettingsService } from '../settings/settings.service.js';
import { PaymentCode } from './entities/payment-code.entity.js';
import { PaymentTransaction } from './entities/payment-transaction.entity.js';
import {
  buildDynamicVietQrUrl,
  extractPaymentCodeToken,
  generateUniquePaymentCode,
  getPublicBankInfo,
  runSerializedTransaction,
  runWithOrderLock,
} from './payment-lock.util.js';

export const MAX_QR_RELOAD_COUNT = 5; // PAY-18, ASM-23
export const MAX_QR_RELOAD_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 giờ từ lúc tạo đơn (PAY-18)

const SYSTEM_ACTOR: AuditActor = { name: 'Hệ thống', phone: null };
const WEBHOOK_ACTOR: AuditActor = { name: 'Webhook Ngân hàng', phone: null };

export interface SePayWebhookPayload {
  id?: string | number;
  gatewayTransactionId?: string | number;
  referenceCode?: string;
  gateway?: string;
  transferType?: string;
  transferAmount?: number | string;
  amount?: number | string;
  content?: string;
  description?: string;
  [key: string]: unknown;
}

export interface WebhookProcessResult {
  ok: true;
  duplicated?: boolean;
  ignored?: boolean;
  status?: 'MATCHED' | 'UNMATCHED';
  orderCode?: string | null;
  orderStatus?: string | null;
  reason?: string | null;
}

function isUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as {
    code?: string;
    driverError?: { code?: string };
    message?: string;
  };
  const code = candidate.code ?? candidate.driverError?.code;
  if (code === '23505' || code === 'SQLITE_CONSTRAINT_UNIQUE') return true;
  const msg = String(candidate.message ?? '');
  return msg.includes('UNIQUE constraint failed') || msg.includes('duplicate key value');
}

function sanitizeRawPayload(payload: SePayWebhookPayload): string {
  const safeCopy: Record<string, unknown> = { ...payload };
  delete safeCopy.apiKey;
  delete safeCopy.secret;
  delete safeCopy.authorization;
  try {
    return JSON.stringify(safeCopy).slice(0, 4000);
  } catch {
    return '{}';
  }
}

function safeCompareSecret(provided: string, expected: string): boolean {
  if (!provided || !expected) return false;
  const bufA = Buffer.from(provided, 'utf8');
  const bufB = Buffer.from(expected, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly dataSource: DataSource,
    @Optional() private readonly settingsService?: SettingsService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  private async getTimeoutMinutes(): Promise<number> {
    if (!this.settingsService) return 15;
    const settings = await this.settingsService.getStorefrontSettings();
    return settings.paymentTimeoutMinutes || 15;
  }

  /**
   * Kiểm tra xác thực Webhook SePay (PAY-04, EDGE-02).
   * Hỗ trợ Authorization: Apikey <key> / Bearer <key> hoặc X-API-Key.
   */
  verifyWebhookAuth(
    authHeader: string | undefined,
    apiKeyHeader: string | undefined,
  ): void {
    const expectedKey = getPaymentGatewayEnvConfig().sepayApiKey;
    if (!expectedKey) {
      this.logger.warn('Từ chối webhook: SEPAY_API_KEY chưa được cấu hình.');
      throw new UnauthorizedException('Webhook chưa được cấu hình khoá xác thực.');
    }

    let provided = apiKeyHeader?.trim() || '';
    if (!provided && authHeader?.trim()) {
      const trimmed = authHeader.trim();
      if (/^(apikey|bearer)\s+/i.test(trimmed)) {
        provided = trimmed.replace(/^(apikey|bearer)\s+/i, '').trim();
      } else {
        provided = trimmed;
      }
    }

    if (!safeCompareSecret(provided, expectedKey)) {
      this.logger.warn('Cảnh báo: Webhook thanh toán gửi sai API key.');
      throw new UnauthorizedException('Khoá xác thực webhook không hợp lệ.');
    }
  }

  /**
   * Kiểm tra hạn & tình trạng còn hàng của đơn PENDING_PAYMENT khi khách mở trang QR (EDGE-32, EDGE-73, ASM-19).
   */
  private async refreshPendingOrderState(
    orderId: number,
    now: Date,
  ): Promise<string[]> {
    return runWithOrderLock(this.dataSource, orderId, async (manager, order) => {
      if (!order || order.status !== 'PENDING_PAYMENT') {
        return [];
      }

      // 1. Hết hạn thanh toán -> CANCELLED_UNPAID (PAYMENT_TIMEOUT)
      if (order.paymentExpiresAt && order.paymentExpiresAt.getTime() <= now.getTime()) {
        const upd = await manager
          .createQueryBuilder()
          .update(Order)
          .set({
            status: 'CANCELLED_UNPAID',
            statusReason: 'PAYMENT_TIMEOUT',
          })
          .where('id = :id AND status = :expected', {
            id: order.id,
            expected: 'PENDING_PAYMENT',
          })
          .execute();

        if (upd.affected === 1) {
          await manager
            .createQueryBuilder()
            .update(PaymentCode)
            .set({ status: 'EXPIRED' })
            .where('orderId = :orderId AND status = :active', {
              orderId: order.id,
              active: 'ACTIVE',
            })
            .execute();

          await manager.save(
            OrderStatusHistory,
            manager.create(OrderStatusHistory, {
              orderId: order.id,
              fromStatus: 'PENDING_PAYMENT',
              toStatus: 'CANCELLED_UNPAID',
              actorName: SYSTEM_ACTOR.name,
              actorPhone: null,
              note: 'Quá hạn thanh toán QR (PAYMENT_TIMEOUT).',
            }),
          );
          await this.auditService?.record(
            {
              actor: SYSTEM_ACTOR,
              action: 'ORDER_PAYMENT_EXPIRED',
              entityType: 'Order',
              entityId: order.id,
              oldValue: { status: 'PENDING_PAYMENT' },
              newValue: {
                status: 'CANCELLED_UNPAID',
                statusReason: 'PAYMENT_TIMEOUT',
              },
              note: `Đơn ${order.orderCode} tự động hết hạn thanh toán.`,
              createdAt: now,
            },
            manager,
          );
        }
        return [];
      }

      // 2. Món bị tắt còn hàng trước khi khách trả tiền -> CANCELLED_UNPAID (ITEM_OUT_OF_STOCK) (ORD-09, EDGE-32)
      const items = await manager.find(OrderItem, { where: { orderId: order.id } });
      const productIds = Array.from(new Set(items.map((i) => i.productId)));
      const products =
        productIds.length > 0
          ? await manager.find(Product, { where: { id: In(productIds) } })
          : [];
      const productMap = new Map(products.map((p) => [p.id, p]));

      const outOfStockNames: string[] = [];
      for (const item of items) {
        const prod = productMap.get(item.productId);
        if (!prod || !prod.isAvailable) {
          outOfStockNames.push(item.productName);
        }
      }

      if (outOfStockNames.length > 0) {
        const upd = await manager
          .createQueryBuilder()
          .update(Order)
          .set({
            status: 'CANCELLED_UNPAID',
            statusReason: 'ITEM_OUT_OF_STOCK',
          })
          .where('id = :id AND status = :expected', {
            id: order.id,
            expected: 'PENDING_PAYMENT',
          })
          .execute();

        if (upd.affected === 1) {
          await manager
            .createQueryBuilder()
            .update(PaymentCode)
            .set({ status: 'EXPIRED' })
            .where('orderId = :orderId AND status = :active', {
              orderId: order.id,
              active: 'ACTIVE',
            })
            .execute();

          await manager.save(
            OrderStatusHistory,
            manager.create(OrderStatusHistory, {
              orderId: order.id,
              fromStatus: 'PENDING_PAYMENT',
              toStatus: 'CANCELLED_UNPAID',
              actorName: SYSTEM_ACTOR.name,
              actorPhone: null,
              note: `Món hết hàng trước khi thanh toán (ITEM_OUT_OF_STOCK): ${outOfStockNames.join(', ')}.`,
            }),
          );
          await this.auditService?.record(
            {
              actor: SYSTEM_ACTOR,
              action: 'ORDER_CANCELLED_ITEM_OOS',
              entityType: 'Order',
              entityId: order.id,
              oldValue: { status: 'PENDING_PAYMENT' },
              newValue: {
                status: 'CANCELLED_UNPAID',
                statusReason: 'ITEM_OUT_OF_STOCK',
                outOfStockNames,
              },
              note: `Huỷ đơn chưa thanh toán ${order.orderCode} do hết hàng: ${outOfStockNames.join(', ')}.`,
              createdAt: now,
            },
            manager,
          );
        }
        return outOfStockNames;
      }

      return [];
    });
  }

  /**
   * Trang thanh toán công khai theo orderCode (không lộ SĐT/địa chỉ — PAY-02, PAY-10, PAY-22, NFR-15).
   */
  async getPublicPaymentStatus(orderCode: string, now = new Date()) {
    const cleanCode = orderCode.trim().toUpperCase();
    const orderRepo = this.dataSource.getRepository(Order);
    let order = await orderRepo.findOne({
      where: { orderCode: cleanCode },
      relations: { items: true },
    });

    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }

    let unavailableItemNames: string[] = [];
    if (order.status === 'PENDING_PAYMENT') {
      // Đọc nhẹ trước: chỉ mở transaction ghi + FOR UPDATE khi đơn thực sự quá hạn hoặc có món vừa hết hàng (NFR-01)
      const isExpiredNow = Boolean(
        order.paymentExpiresAt &&
          order.paymentExpiresAt.getTime() <= now.getTime(),
      );
      const itemProductIds = Array.from(
        new Set((order.items ?? []).map((i) => i.productId)),
      );
      let hasOosNow = false;
      if (!isExpiredNow && itemProductIds.length > 0) {
        const products = await this.dataSource
          .getRepository(Product)
          .find({ where: { id: In(itemProductIds) } });
        const prodMap = new Map(products.map((p) => [p.id, p]));
        hasOosNow = (order.items ?? []).some((i) => {
          const p = prodMap.get(i.productId);
          return !p || !p.isAvailable;
        });
      }

      if (isExpiredNow || hasOosNow) {
        unavailableItemNames = await this.refreshPendingOrderState(order.id, now);
        order =
          (await orderRepo.findOne({
            where: { id: order.id },
            relations: { items: true },
          })) ?? order;
      }
    }

    // Kiểm tra khả năng bấm "Lấy mã QR mới" (PAY-17, PAY-18)
    let canReloadQr = false;
    let reloadBlockedReason: string | null = null;

    if (
      order.status === 'CANCELLED_UNPAID' &&
      order.statusReason === 'PAYMENT_TIMEOUT'
    ) {
      const within24h =
        now.getTime() - order.createdAt.getTime() <= MAX_QR_RELOAD_WINDOW_MS;
      if (!within24h) {
        reloadBlockedReason =
          'Đơn hàng đã quá 24 giờ kể từ lúc tạo. Vui lòng đặt đơn mới.';
      } else if (order.qrReloadCount >= MAX_QR_RELOAD_COUNT) {
        reloadBlockedReason = `Đơn hàng đã đạt giới hạn tối đa ${MAX_QR_RELOAD_COUNT} lần lấy mã QR mới. Vui lòng đặt đơn mới.`;
      } else {
        const productIds = Array.from(
          new Set(order.items.map((i) => i.productId)),
        );
        const products =
          productIds.length > 0
            ? await this.dataSource
                .getRepository(Product)
                .find({ where: { id: In(productIds) } })
            : [];
        const prodMap = new Map(products.map((p) => [p.id, p]));
        const oosNames = order.items
          .filter((i) => {
            const p = prodMap.get(i.productId);
            return !p || !p.isAvailable;
          })
          .map((i) => i.productName);

        if (oosNames.length > 0) {
          unavailableItemNames = oosNames;
          reloadBlockedReason = `Các món sau hiện đã hết hàng: ${oosNames.join(', ')}. Vui lòng chọn món khác và đặt đơn mới.`;
        } else {
          canReloadQr = true;
        }
      }
    } else if (
      order.status === 'CANCELLED_UNPAID' &&
      order.statusReason === 'ITEM_OUT_OF_STOCK'
    ) {
      reloadBlockedReason =
        'Đơn hàng đã huỷ do có món tạm hết hàng. Vui lòng quay lại giỏ hàng chọn món khác.';
    }

    const showQr =
      order.status === 'PENDING_PAYMENT' && Boolean(order.paymentCode);

    return {
      orderCode: order.orderCode,
      status: order.status,
      statusReason: order.statusReason,
      deliveryDate: order.deliveryDate,
      subtotal: Number(order.subtotal),
      shippingFee: Number(order.shippingFee),
      totalAmount: Number(order.totalAmount),
      paymentCode: showQr ? order.paymentCode : null,
      paymentExpiresAt: order.paymentExpiresAt,
      serverNow: now.toISOString(),
      qrReloadCount: order.qrReloadCount,
      maxQrReloadCount: MAX_QR_RELOAD_COUNT,
      canReloadQr,
      reloadBlockedReason,
      unavailableItemNames,
      qrImageUrl:
        showQr && order.paymentCode
          ? buildDynamicVietQrUrl(Number(order.totalAmount), order.paymentCode)
          : null,
      bankInfo: getPublicBankInfo(),
      paidAt: order.paidAt,
      createdAt: order.createdAt,
      items: order.items.map((item) => ({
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
   * Cấp mã QR mới khi đơn quá hạn thanh toán (PAY-17..22, CONC-09, EDGE-06, EDGE-78, EDGE-81).
   */
  async reloadQr(orderCode: string, now = new Date()) {
    const cleanCode = orderCode.trim().toUpperCase();
    const existing = await this.dataSource
      .getRepository(Order)
      .findOne({ where: { orderCode: cleanCode } });

    if (!existing) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }

    const timeoutMinutes = await this.getTimeoutMinutes();

    const reloadOutcome = await runWithOrderLock<
      { ok: true } | { ok: false; oosNames: string[] }
    >(this.dataSource, existing.id, async (manager, order) => {
      if (!order) {
        throw new NotFoundException('Không tìm thấy đơn hàng.');
      }

      // Kiểm tra món hết hàng trước cả nhánh idempotent PENDING_PAYMENT còn hạn (PAY-21, ORD-09)
      if (order.status === 'PENDING_PAYMENT') {
        const pendingItems = await manager.find(OrderItem, {
          where: { orderId: order.id },
        });
        const pendingProdIds = Array.from(
          new Set(pendingItems.map((i) => i.productId)),
        );
        const pendingProducts =
          pendingProdIds.length > 0
            ? await manager.find(Product, { where: { id: In(pendingProdIds) } })
            : [];
        const pendingProdMap = new Map(pendingProducts.map((p) => [p.id, p]));
        const pendingOosNames = Array.from(
          new Set(
            pendingItems
              .filter((i) => {
                const p = pendingProdMap.get(i.productId);
                return !p || !p.isAvailable;
              })
              .map((i) => i.productName),
          ),
        );

        if (pendingOosNames.length > 0) {
          const upd = await manager
            .createQueryBuilder()
            .update(Order)
            .set({
              status: 'CANCELLED_UNPAID',
              statusReason: 'ITEM_OUT_OF_STOCK',
            })
            .where('id = :id AND status = :expected', {
              id: order.id,
              expected: 'PENDING_PAYMENT',
            })
            .execute();
          if (upd.affected === 1) {
            await manager
              .createQueryBuilder()
              .update(PaymentCode)
              .set({ status: 'EXPIRED' })
              .where('orderId = :orderId AND status = :active', {
                orderId: order.id,
                active: 'ACTIVE',
              })
              .execute();
            await manager.save(
              OrderStatusHistory,
              manager.create(OrderStatusHistory, {
                orderId: order.id,
                fromStatus: 'PENDING_PAYMENT',
                toStatus: 'CANCELLED_UNPAID',
                actorName: SYSTEM_ACTOR.name,
                actorPhone: null,
                note: `Huỷ đơn khi lấy QR mới do món hết hàng: ${pendingOosNames.join(', ')}.`,
              }),
            );
            await this.auditService?.record(
              {
                actor: SYSTEM_ACTOR,
                action: 'ORDER_CANCELLED_ITEM_OOS',
                entityType: 'Order',
                entityId: order.id,
                oldValue: { status: 'PENDING_PAYMENT' },
                newValue: {
                  status: 'CANCELLED_UNPAID',
                  statusReason: 'ITEM_OUT_OF_STOCK',
                  oosNames: pendingOosNames,
                },
                note: `Huỷ đơn ${order.orderCode} khi reload QR vì món đã hết hàng.`,
                createdAt: now,
              },
              manager,
            );
          }
          return { ok: false, oosNames: pendingOosNames };
        }

        // CONC-09 #2 & EDGE-81: Nếu đơn đã ở PENDING_PAYMENT với mã ACTIVE còn hạn & món còn hàng -> trả về QR hiện hành (idempotent)
        if (
          order.paymentExpiresAt &&
          order.paymentExpiresAt.getTime() > now.getTime()
        ) {
          return { ok: true };
        }
      }

      if (order.status === 'PAID' || order.status === 'OUT_OF_STOCK') {
        throw new ConflictException(
          'Đơn hàng đã được thanh toán, không cần lấy mã QR mới.',
        );
      }

      if (
        order.status === 'CANCELLED_UNPAID' &&
        order.statusReason === 'ITEM_OUT_OF_STOCK'
      ) {
        throw new ConflictException(
          'Đơn hàng đã bị huỷ do món hết hàng. Vui lòng quay lại giỏ hàng chọn món khác và đặt đơn mới.',
        );
      }

      const isEligibleStatus =
        order.status === 'PENDING_PAYMENT' ||
        (order.status === 'CANCELLED_UNPAID' &&
          order.statusReason === 'PAYMENT_TIMEOUT');

      if (!isEligibleStatus) {
        throw new ConflictException(
          'Trạng thái đơn hàng hiện tại không thể lấy mã QR mới.',
        );
      }

      // PAY-18 #2: Kiểm tra còn trong 24 giờ từ lúc tạo đơn
      if (now.getTime() - order.createdAt.getTime() > MAX_QR_RELOAD_WINDOW_MS) {
        throw new GoneException(
          'Đơn hàng đã quá 24 giờ kể từ lúc tạo. Vui lòng tạo đơn hàng mới.',
        );
      }

      // PAY-18 #3: Kiểm tra tối đa 5 lần lấy QR mới
      if (order.qrReloadCount >= MAX_QR_RELOAD_COUNT) {
        throw new BadRequestException(
          `Đơn hàng đã đạt giới hạn tối đa ${MAX_QR_RELOAD_COUNT} lần lấy mã QR mới. Vui lòng tạo đơn hàng mới.`,
        );
      }

      // PAY-18 #4: Kiểm tra tất cả món trong đơn còn hàng
      const items = await manager.find(OrderItem, { where: { orderId: order.id } });
      const productIds = Array.from(new Set(items.map((i) => i.productId)));
      const products =
        productIds.length > 0
          ? await manager.find(Product, { where: { id: In(productIds) } })
          : [];
      const prodMap = new Map(products.map((p) => [p.id, p]));
      const oosNames = Array.from(
        new Set(
          items
            .filter((i) => {
              const p = prodMap.get(i.productId);
              return !p || !p.isAvailable;
            })
            .map((i) => i.productName),
        ),
      );

      if (oosNames.length > 0) {
        // Commit trạng thái hết hạn/hết hàng trước khi trả lỗi 409 (tránh rollback bên trong transaction)
        if (order.status === 'PENDING_PAYMENT') {
          const upd = await manager
            .createQueryBuilder()
            .update(Order)
            .set({
              status: 'CANCELLED_UNPAID',
              statusReason: 'ITEM_OUT_OF_STOCK',
            })
            .where('id = :id AND status = :expected', {
              id: order.id,
              expected: 'PENDING_PAYMENT',
            })
            .execute();
          if (upd.affected === 1) {
            await manager
              .createQueryBuilder()
              .update(PaymentCode)
              .set({ status: 'EXPIRED' })
              .where('orderId = :orderId AND status = :active', {
                orderId: order.id,
                active: 'ACTIVE',
              })
              .execute();
            await manager.save(
              OrderStatusHistory,
              manager.create(OrderStatusHistory, {
                orderId: order.id,
                fromStatus: 'PENDING_PAYMENT',
                toStatus: 'CANCELLED_UNPAID',
                actorName: SYSTEM_ACTOR.name,
                actorPhone: null,
                note: `Huỷ đơn quá hạn khi lấy QR mới do món hết hàng: ${oosNames.join(', ')}.`,
              }),
            );
            await this.auditService?.record(
              {
                actor: SYSTEM_ACTOR,
                action: 'ORDER_CANCELLED_ITEM_OOS',
                entityType: 'Order',
                entityId: order.id,
                oldValue: { status: 'PENDING_PAYMENT' },
                newValue: {
                  status: 'CANCELLED_UNPAID',
                  statusReason: 'ITEM_OUT_OF_STOCK',
                  oosNames,
                },
                note: `Huỷ đơn ${order.orderCode} khi reload QR vì món đã hết hàng.`,
                createdAt: now,
              },
              manager,
            );
          }
        }
        return { ok: false, oosNames };
      }

      // PAY-19 & CONC-09 #4: Vô hiệu hoá mọi mã QR cũ (SUPERSEDED), tạo mã mới ACTIVE, tăng qrReloadCount
      const prevStatus = order.status;
      const oldPaymentCode = order.paymentCode;

      await manager
        .createQueryBuilder()
        .update(PaymentCode)
        .set({ status: 'SUPERSEDED', supersededAt: now })
        .where('orderId = :orderId AND status IN (:...statuses)', {
          orderId: order.id,
          statuses: ['ACTIVE', 'EXPIRED'],
        })
        .execute();

      const nextReloadCount = order.qrReloadCount + 1;
      const newCode = generateUniquePaymentCode();
      const newExpiresAt = new Date(now.getTime() + timeoutMinutes * 60 * 1000);

      await manager.save(
        PaymentCode,
        manager.create(PaymentCode, {
          orderId: order.id,
          code: newCode,
          attemptNo: nextReloadCount + 1,
          amount: Number(order.totalAmount),
          expiresAt: newExpiresAt,
          status: 'ACTIVE',
          createdAt: now,
          supersededAt: null,
          paidAt: null,
        }),
      );

      const upd = await manager
        .createQueryBuilder()
        .update(Order)
        .set({
          status: 'PENDING_PAYMENT',
          statusReason: null,
          paymentCode: newCode,
          paymentExpiresAt: newExpiresAt,
          qrReloadCount: nextReloadCount,
        })
        .where('id = :id AND status = :expected', {
          id: order.id,
          expected: prevStatus,
        })
        .execute();

      if (upd.affected !== 1) {
        throw new ConflictException(
          'Trạng thái đơn vừa thay đổi. Vui lòng tải lại trang thanh toán.',
        );
      }

      await manager.save(
        OrderStatusHistory,
        manager.create(OrderStatusHistory, {
          orderId: order.id,
          fromStatus: prevStatus,
          toStatus: 'PENDING_PAYMENT',
          actorName: 'Khách hàng',
          actorPhone: null,
          note: `Lấy mã QR mới lần ${nextReloadCount} (mã cũ ${oldPaymentCode ?? '—'} đã bị thay thế).`,
        }),
      );

      await this.auditService?.record(
        {
          actor: { name: 'Khách hàng', phone: null },
          action: 'ORDER_QR_RELOADED',
          entityType: 'Order',
          entityId: order.id,
          oldValue: {
            status: prevStatus,
            paymentCode: oldPaymentCode,
            qrReloadCount: order.qrReloadCount,
          },
          newValue: {
            status: 'PENDING_PAYMENT',
            paymentCode: newCode,
            qrReloadCount: nextReloadCount,
          },
          note: `Cấp mã QR mới lần ${nextReloadCount} cho đơn ${order.orderCode}.`,
          createdAt: now,
        },
        manager,
      );

      return { ok: true };
    });

    if (!reloadOutcome.ok) {
      throw new ConflictException(
        `Không thể lấy mã QR mới vì các món sau đã tạm hết hàng: ${reloadOutcome.oosNames.join(', ')}. Vui lòng chọn món khác và đặt đơn mới.`,
      );
    }

    return this.getPublicPaymentStatus(cleanCode, now);
  }

  /**
   * Xử lý Webhook thanh toán ngân hàng (SePay) chuẩn PAY-04..09, PAY-15..20, CONC-05..10, CONC-16.
   */
  async handleSePayWebhook(
    payload: SePayWebhookPayload,
    authHeader: string | undefined,
    apiKeyHeader: string | undefined,
    now = new Date(),
  ): Promise<WebhookProcessResult> {
    this.verifyWebhookAuth(authHeader, apiKeyHeader);
    const receivedAt = now; // Ghi nhận giờ server ngay khi tiếp nhận webhook (CONC-07)

    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new BadRequestException(
        'Dữ liệu webhook không hợp lệ (thiếu nội dung JSON).',
      );
    }

    // Bỏ qua giao dịch tiền ra (transferType = 'out')
    if (
      typeof payload.transferType === 'string' &&
      payload.transferType.trim().toLowerCase() === 'out'
    ) {
      return { ok: true, ignored: true, reason: 'OUTGOING_TRANSFER' };
    }

    const rawTxId: unknown =
      payload.gatewayTransactionId ?? payload.id ?? payload.referenceCode;
    const gatewayTransactionId =
      typeof rawTxId === 'string'
        ? rawTxId.trim()
        : typeof rawTxId === 'number' && Number.isFinite(rawTxId)
          ? String(rawTxId)
          : '';
    const rawAmount: unknown = payload.transferAmount ?? payload.amount;
    const amount =
      typeof rawAmount === 'number'
        ? rawAmount
        : typeof rawAmount === 'string' && /^\d+$/.test(rawAmount.trim())
          ? Number(rawAmount.trim())
          : Number.NaN;
    const rawContent: unknown = payload.content ?? payload.description ?? '';
    const content = typeof rawContent === 'string' ? rawContent.trim() : '';
    const rawGateway: unknown =
      payload.gateway ?? getPaymentGatewayEnvConfig().provider ?? 'sepay';
    const gateway = (typeof rawGateway === 'string' ? rawGateway : 'sepay')
      .trim()
      .slice(0, 40);

    // EDGE-14: Giao dịch âm/0đ, vượt giới hạn số nguyên an toàn, hoặc thiếu/quá dài mã giao dịch -> từ chối 400
    if (
      !gatewayTransactionId ||
      gatewayTransactionId.length > 120 ||
      !Number.isSafeInteger(amount) ||
      amount <= 0 ||
      amount > 999_999_999_999
    ) {
      this.logger.warn(
        `Từ chối webhook dữ liệu không hợp lệ: txId="${gatewayTransactionId.slice(0, 40)}", amount="${String(rawAmount)}"`,
      );
      throw new BadRequestException(
        'Dữ liệu giao dịch webhook thiếu trường bắt buộc hoặc số tiền không hợp lệ.',
      );
    }

    // PAY-05 / EDGE-01: Kiểm tra idempotent nhanh theo gatewayTransactionId
    const txRepo = this.dataSource.getRepository(PaymentTransaction);
    const alreadyExists = await txRepo.findOne({
      where: { gatewayTransactionId },
    });
    if (alreadyExists) {
      return {
        ok: true,
        duplicated: true,
        status: alreadyExists.status,
        reason: alreadyExists.unmatchedReason,
      };
    }

    const rawPayloadStr = sanitizeRawPayload(payload);
    const token = extractPaymentCodeToken(content);

    // Không tìm thấy mã thanh toán chuẩn OMNI... -> lưu UNMATCHED (EDGE-04, CONC-10)
    if (!token) {
      return this.recordStandaloneUnmatched({
        gateway,
        gatewayTransactionId,
        amount,
        content,
        rawPayload: rawPayloadStr,
        reason: 'Không khớp mã thanh toán',
        receivedAt,
      });
    }

    const paymentCodeRow = await this.dataSource
      .getRepository(PaymentCode)
      .findOne({ where: { code: token } });

    if (!paymentCodeRow) {
      return this.recordStandaloneUnmatched({
        gateway,
        gatewayTransactionId,
        amount,
        content,
        rawPayload: rawPayloadStr,
        reason: 'Không tìm thấy mã thanh toán trên hệ thống',
        receivedAt,
      });
    }

    // Có PaymentCode -> khoá dòng đơn FOR UPDATE để quyết định nguyên tử (CONC-02, CONC-05, CONC-07, CONC-16)
    try {
      return await runWithOrderLock(
        this.dataSource,
        paymentCodeRow.orderId,
        async (manager, lockedOrder) => {
          const txRepoInTx = manager.getRepository(PaymentTransaction);
          const pcRepoInTx = manager.getRepository(PaymentCode);

          // Kiểm tra idempotent lần 2 bên trong khoá (EDGE-80)
          const dupInTx = await txRepoInTx.findOne({
            where: { gatewayTransactionId },
          });
          if (dupInTx) {
            return {
              ok: true,
              duplicated: true,
              status: dupInTx.status,
              reason: dupInTx.unmatchedReason,
            };
          }

          const pc = await pcRepoInTx.findOne({
            where: { id: paymentCodeRow.id },
          });

          if (!lockedOrder || !pc) {
            const savedUnmatched = await txRepoInTx.save(
              txRepoInTx.create({
                orderId: null,
                paymentCodeId: null,
                gateway,
                gatewayTransactionId,
                amount,
                content: content.slice(0, 500),
                rawPayload: rawPayloadStr,
                status: 'UNMATCHED',
                unmatchedReason: 'Đơn hàng không tồn tại',
                receivedAt,
                handledAt: null,
                handledNote: null,
              }),
            );
            return {
              ok: true,
              status: savedUnmatched.status,
              reason: savedUnmatched.unmatchedReason,
            };
          }

          const recordUnmatchedForOrder = async (
            reason: string,
          ): Promise<WebhookProcessResult> => {
            await txRepoInTx.save(
              txRepoInTx.create({
                orderId: lockedOrder.id,
                paymentCodeId: pc.id,
                gateway,
                gatewayTransactionId,
                amount,
                content: content.slice(0, 500),
                rawPayload: rawPayloadStr,
                status: 'UNMATCHED',
                unmatchedReason: reason,
                receivedAt,
                handledAt: null,
                handledNote: null,
              }),
            );
            await this.auditService?.record(
              {
                actor: WEBHOOK_ACTOR,
                action: 'PAYMENT_UNMATCHED',
                entityType: 'Order',
                entityId: lockedOrder.id,
                newValue: {
                  gatewayTransactionId,
                  amount,
                  paymentCode: pc.code,
                  reason,
                },
                note: `Giao dịch ${gatewayTransactionId} chưa khớp đơn ${lockedOrder.orderCode}: ${reason}.`,
                createdAt: receivedAt,
              },
              manager,
            );
            return {
              ok: true,
              status: 'UNMATCHED',
              orderCode: lockedOrder.orderCode,
              orderStatus: lockedOrder.status,
              reason,
            };
          };

          // 1. Mã QR cũ đã bị thay thế (PAY-20, CONC-10, EDGE-82)
          if (pc.status === 'SUPERSEDED') {
            return recordUnmatchedForOrder('Mã QR cũ đã bị thay thế');
          }

          // 2. Sai số tiền chuyển khoản (PAY-08, EDGE-03)
          if (amount !== Number(lockedOrder.totalAmount)) {
            return recordUnmatchedForOrder(
              `Sai số tiền chuyển khoản (nhận ${amount.toLocaleString('vi-VN')}đ, cần ${Number(lockedOrder.totalAmount).toLocaleString('vi-VN')}đ)`,
            );
          }

          // 3. Kiểm tra trạng thái đơn & hạn thanh toán (kèm ngoại lệ tranh chấp CONC-07 & PAY-07/EDGE-07)
          const isNormalPending =
            lockedOrder.status === 'PENDING_PAYMENT' && pc.status === 'ACTIVE';
          const isConc07OnTimeException =
            lockedOrder.status === 'CANCELLED_UNPAID' &&
            lockedOrder.statusReason === 'PAYMENT_TIMEOUT' &&
            pc.status === 'EXPIRED' &&
            lockedOrder.paymentCode === pc.code &&
            receivedAt.getTime() <= pc.expiresAt.getTime();
          const isOosCancelledOnTimePayment =
            lockedOrder.status === 'CANCELLED_UNPAID' &&
            lockedOrder.statusReason === 'ITEM_OUT_OF_STOCK' &&
            (pc.status === 'ACTIVE' || pc.status === 'EXPIRED') &&
            lockedOrder.paymentCode === pc.code &&
            receivedAt.getTime() <= pc.expiresAt.getTime();

          if (
            !isNormalPending &&
            !isConc07OnTimeException &&
            !isOosCancelledOnTimePayment
          ) {
            if (
              lockedOrder.status === 'PAID' ||
              lockedOrder.status === 'OUT_OF_STOCK' ||
              lockedOrder.status === 'SHIPPED' ||
              lockedOrder.status === 'COMPLETED'
            ) {
              return recordUnmatchedForOrder('Đơn hàng đã thanh toán trước đó');
            }
            return recordUnmatchedForOrder('Đơn hàng đã hết hạn hoặc đã huỷ');
          }

          if (receivedAt.getTime() > pc.expiresAt.getTime()) {
            return recordUnmatchedForOrder('Chuyển khoản sau thời hạn thanh toán');
          }

          // 4. Kiểm tra món còn hàng ngay trong transaction (PAY-07, CONC-16, EDGE-07, EDGE-89)
          const orderItems = await manager.find(OrderItem, {
            where: { orderId: lockedOrder.id },
          });
          const productIds = Array.from(
            new Set(orderItems.map((i) => i.productId)),
          );
          const products =
            productIds.length > 0
              ? await manager.find(Product, { where: { id: In(productIds) } })
              : [];
          const prodMap = new Map(products.map((p) => [p.id, p]));
          const oosNames = orderItems
            .filter((i) => {
              const p = prodMap.get(i.productId);
              return !p || !p.isAvailable;
            })
            .map((i) => i.productName);

          const prevStatus = lockedOrder.status;
          const nextStatus =
            isOosCancelledOnTimePayment || oosNames.length > 0
              ? 'OUT_OF_STOCK'
              : 'PAID';

          // Compare-and-set đổi trạng thái đơn (CONC-03)
          const orderUpd = await manager
            .createQueryBuilder()
            .update(Order)
            .set({
              status: nextStatus,
              statusReason: null,
              paidAt: receivedAt,
            })
            .where('id = :id AND status = :expectedStatus', {
              id: lockedOrder.id,
              expectedStatus: prevStatus,
            })
            .execute();

          if (orderUpd.affected !== 1) {
            return recordUnmatchedForOrder('Trạng thái đơn vừa thay đổi đồng thời');
          }

          await manager
            .createQueryBuilder()
            .update(PaymentCode)
            .set({ status: 'PAID', paidAt: receivedAt })
            .where('id = :id AND status IN (:...allowed)', {
              id: pc.id,
              allowed: ['ACTIVE', 'EXPIRED'],
            })
            .execute();

          await txRepoInTx.save(
            txRepoInTx.create({
              orderId: lockedOrder.id,
              paymentCodeId: pc.id,
              gateway,
              gatewayTransactionId,
              amount,
              content: content.slice(0, 500),
              rawPayload: rawPayloadStr,
              status: 'MATCHED',
              unmatchedReason: null,
              receivedAt,
              handledAt: null,
              handledNote: null,
            }),
          );

          const timelineNote =
            nextStatus === 'OUT_OF_STOCK'
              ? `Đã nhận tiền (${gatewayTransactionId}) nhưng có món hết hàng (${oosNames.join(', ')}) → chuyển luồng hoàn tiền.`
              : isConc07OnTimeException
                ? `Webhook nhận đúng hạn (${gatewayTransactionId}) thắng job hết hạn → Đã thanh toán.`
                : `Xác nhận thanh toán tự động qua webhook (${gatewayTransactionId}).`;

          await manager.save(
            OrderStatusHistory,
            manager.create(OrderStatusHistory, {
              orderId: lockedOrder.id,
              fromStatus: prevStatus,
              toStatus: nextStatus,
              actorName: WEBHOOK_ACTOR.name,
              actorPhone: null,
              note: timelineNote,
            }),
          );

          await this.auditService?.record(
            {
              actor: WEBHOOK_ACTOR,
              action:
                nextStatus === 'OUT_OF_STOCK'
                  ? 'PAYMENT_MATCHED_OOS'
                  : 'PAYMENT_MATCHED',
              entityType: 'Order',
              entityId: lockedOrder.id,
              oldValue: { status: prevStatus },
              newValue: {
                status: nextStatus,
                gatewayTransactionId,
                amount,
                paymentCode: pc.code,
              },
              note: timelineNote,
              createdAt: receivedAt,
            },
            manager,
          );

          return {
            ok: true,
            status: 'MATCHED',
            orderCode: lockedOrder.orderCode,
            orderStatus: nextStatus,
            reason: null,
          };
        },
      );
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return { ok: true, duplicated: true };
      }
      throw err;
    }
  }

  private async recordStandaloneUnmatched(input: {
    gateway: string;
    gatewayTransactionId: string;
    amount: number;
    content: string;
    rawPayload: string;
    reason: string;
    receivedAt: Date;
  }): Promise<WebhookProcessResult> {
    try {
      return await runSerializedTransaction(this.dataSource, async (manager) => {
        const txRepo = manager.getRepository(PaymentTransaction);
        const dup = await txRepo.findOne({
          where: { gatewayTransactionId: input.gatewayTransactionId },
        });
        if (dup) {
          return {
            ok: true,
            duplicated: true,
            status: dup.status,
            reason: dup.unmatchedReason,
          };
        }
        await txRepo.save(
          txRepo.create({
            orderId: null,
            paymentCodeId: null,
            gateway: input.gateway,
            gatewayTransactionId: input.gatewayTransactionId,
            amount: input.amount,
            content: input.content.slice(0, 500),
            rawPayload: input.rawPayload,
            status: 'UNMATCHED',
            unmatchedReason: input.reason,
            receivedAt: input.receivedAt,
            handledAt: null,
            handledNote: null,
          }),
        );
        await this.auditService?.record(
          {
            actor: WEBHOOK_ACTOR,
            action: 'PAYMENT_UNMATCHED',
            entityType: 'PaymentTransaction',
            entityId: input.gatewayTransactionId,
            newValue: {
              gatewayTransactionId: input.gatewayTransactionId,
              amount: input.amount,
              reason: input.reason,
            },
            note: `Giao dịch chưa khớp (${input.gatewayTransactionId}): ${input.reason}.`,
            createdAt: input.receivedAt,
          },
          manager,
        );
        return {
          ok: true,
          status: 'UNMATCHED',
          orderCode: null,
          orderStatus: null,
          reason: input.reason,
        };
      });
    } catch (err) {
      if (isUniqueConstraintError(err)) {
        return { ok: true, duplicated: true };
      }
      throw err;
    }
  }

  /**
   * Job tự động hết hạn đơn PENDING_PAYMENT quá hạn thanh toán (CONC-08, EDGE-73, EDGE-88).
   * An toàn khi chạy nhiều worker song song.
   */
  async expireOverdueOrders(now = new Date()): Promise<number> {
    const overdueOrders = await this.dataSource.getRepository(Order).find({
      select: { id: true },
      where: {
        status: 'PENDING_PAYMENT',
        paymentExpiresAt: LessThan(now),
      },
      take: 100,
    });

    let expiredCount = 0;
    for (const candidate of overdueOrders) {
      const didExpire = await runWithOrderLock(
        this.dataSource,
        candidate.id,
        async (manager, lockedOrder) => {
          if (
            !lockedOrder ||
            lockedOrder.status !== 'PENDING_PAYMENT' ||
            !lockedOrder.paymentExpiresAt ||
            lockedOrder.paymentExpiresAt.getTime() >= now.getTime()
          ) {
            return false;
          }

          const upd = await manager
            .createQueryBuilder()
            .update(Order)
            .set({
              status: 'CANCELLED_UNPAID',
              statusReason: 'PAYMENT_TIMEOUT',
            })
            .where('id = :id AND status = :expected AND paymentExpiresAt < :now', {
              id: lockedOrder.id,
              expected: 'PENDING_PAYMENT',
              now,
            })
            .execute();

          if (upd.affected !== 1) {
            return false;
          }

          await manager
            .createQueryBuilder()
            .update(PaymentCode)
            .set({ status: 'EXPIRED' })
            .where('orderId = :orderId AND status = :active', {
              orderId: lockedOrder.id,
              active: 'ACTIVE',
            })
            .execute();

          await manager.save(
            OrderStatusHistory,
            manager.create(OrderStatusHistory, {
              orderId: lockedOrder.id,
              fromStatus: 'PENDING_PAYMENT',
              toStatus: 'CANCELLED_UNPAID',
              actorName: SYSTEM_ACTOR.name,
              actorPhone: null,
              note: 'Quá hạn thanh toán QR (PAYMENT_TIMEOUT).',
            }),
          );

          await this.auditService?.record(
            {
              actor: SYSTEM_ACTOR,
              action: 'ORDER_PAYMENT_EXPIRED',
              entityType: 'Order',
              entityId: lockedOrder.id,
              oldValue: { status: 'PENDING_PAYMENT' },
              newValue: {
                status: 'CANCELLED_UNPAID',
                statusReason: 'PAYMENT_TIMEOUT',
              },
              note: `Job hết hạn chuyển đơn ${lockedOrder.orderCode} sang CANCELLED_UNPAID.`,
              createdAt: now,
            },
            manager,
          );

          return true;
        },
      );

      if (didExpire) {
        expiredCount++;
      }
    }

    return expiredCount;
  }

  /**
   * Danh sách giao dịch chưa khớp cho Admin (PAY-14).
   */
  async listUnmatchedTransactions(params: {
    handled?: 'all' | 'true' | 'false';
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(params.limit) || 20));

    const qb = this.dataSource
      .getRepository(PaymentTransaction)
      .createQueryBuilder('tx')
      .leftJoinAndSelect('tx.order', 'order')
      .where('tx.status = :status', { status: 'UNMATCHED' })
      .orderBy('tx.receivedAt', 'DESC')
      .addOrderBy('tx.id', 'DESC');

    if (params.handled === 'false') {
      qb.andWhere('tx.handledAt IS NULL');
    } else if (params.handled === 'true') {
      qb.andWhere('tx.handledAt IS NOT NULL');
    }

    const [rows, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items: rows.map((row) => ({
        id: row.id,
        gateway: row.gateway,
        gatewayTransactionId: row.gatewayTransactionId,
        amount: Number(row.amount),
        content: row.content,
        status: row.status,
        unmatchedReason: row.unmatchedReason,
        receivedAt: row.receivedAt,
        handledAt: row.handledAt,
        handledNote: row.handledNote,
        orderId: row.orderId,
        orderCode: row.order?.orderCode ?? null,
      })),
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  /**
   * Admin đánh dấu đã xử lý giao dịch chưa khớp — bắt buộc ghi chú (PAY-14, EDGE-16, AUD-01).
   */
  async markUnmatchedHandled(
    id: number,
    handledNote: string,
    actor: AuditActor,
    now = new Date(),
  ) {
    const cleanNote = handledNote.trim();
    if (cleanNote.length < 3) {
      throw new BadRequestException(
        'Vui lòng nhập ghi chú cách xử lý giao dịch chưa khớp (tối thiểu 3 ký tự).',
      );
    }

    return runSerializedTransaction(this.dataSource, async (manager) => {
      const txRepo = manager.getRepository(PaymentTransaction);
      const tx = await txRepo.findOne({ where: { id } });
      if (!tx) {
        throw new NotFoundException(`Không tìm thấy giao dịch #${id}.`);
      }
      if (tx.status !== 'UNMATCHED') {
        throw new ConflictException(
          'Chỉ có thể đánh dấu xử lý đối với giao dịch chưa khớp (UNMATCHED).',
        );
      }
      if (tx.handledAt) {
        throw new ConflictException(
          'Giao dịch chưa khớp này đã được đánh dấu xử lý trước đó.',
        );
      }

      const upd = await manager
        .createQueryBuilder()
        .update(PaymentTransaction)
        .set({ handledAt: now, handledNote: cleanNote })
        .where('id = :id AND status = :status AND handledAt IS NULL', {
          id,
          status: 'UNMATCHED',
        })
        .execute();

      if (upd.affected !== 1) {
        throw new ConflictException(
          'Giao dịch vừa được quản trị viên khác xử lý.',
        );
      }

      await this.auditService?.record(
        {
          actor,
          action: 'PAYMENT_UNMATCHED_HANDLED',
          entityType: 'PaymentTransaction',
          entityId: tx.id,
          oldValue: { handledAt: null, handledNote: null },
          newValue: { handledAt: now, handledNote: cleanNote },
          note: `Đánh dấu đã xử lý giao dịch ${tx.gatewayTransactionId}: ${cleanNote}`,
          createdAt: now,
        },
        manager,
      );

      return {
        id: tx.id,
        gatewayTransactionId: tx.gatewayTransactionId,
        handledAt: now,
        handledNote: cleanNote,
      };
    });
  }
}
