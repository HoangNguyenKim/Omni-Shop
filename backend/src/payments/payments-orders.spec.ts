import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { AuditService } from '../audit/audit.service.js';
import { AuditLog } from '../audit/entities/audit-log.entity.js';
import {
  ALL_ENTITIES,
  ensureCustomDatabaseIndexes,
} from '../database/database.module.js';
import { OrderItem } from '../orders/entities/order-item.entity.js';
import { OrderStatusHistory } from '../orders/entities/order-status-history.entity.js';
import { Order } from '../orders/entities/order.entity.js';
import { OrdersService } from '../orders/orders.service.js';
import { Product } from '../products/entities/product.entity.js';
import { runSeed } from '../seed.js';
import { SiteSetting } from '../settings/entities/site-setting.entity.js';
import { SettingsService } from '../settings/settings.service.js';
import { PaymentCode } from './entities/payment-code.entity.js';
import { PaymentTransaction } from './entities/payment-transaction.entity.js';
import {
  extractPaymentCodeToken,
  generateUniquePaymentCode,
  runSerializedTransaction,
} from './payment-lock.util.js';
import { PaymentsService } from './payments.service.js';

const TEST_SEPAY_KEY = 'test-sepay-webhook-secret-2027';
const TEST_ADMIN = { name: 'Chủ quán LENA LE', phone: '0962835015', ip: '10.0.0.1' };
const FIXED_NOW = new Date('2027-01-10T03:00:00.000Z'); // 10:00 giờ VN ngày 2027-01-10
const VALID_DELIVERY_DATE = '2027-01-12'; // +2 ngày

describe('Stage 2 — Hanoi Orders, Dynamic QR, SePay Webhook, Reload QR, Admin Ops & Concurrency', () => {
  let tempDir: string;
  let ds: DataSource;
  let auditService: AuditService;
  let settingsService: SettingsService;
  let ordersService: OrdersService;
  let paymentsService: PaymentsService;
  let seededProducts: Product[];

  beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'omnishop-stage2-'));
    ds = new DataSource({
      type: 'better-sqlite3',
      database: join(tempDir, 'stage2.sqlite'),
      entities: ALL_ENTITIES,
      synchronize: true,
      enableWAL: true,
    });
    await ds.initialize();
    await ensureCustomDatabaseIndexes(ds);
    await runSeed(ds);

    auditService = new AuditService(ds.getRepository(AuditLog));
    settingsService = new SettingsService(
      ds.getRepository(SiteSetting),
      auditService,
    );
    ordersService = new OrdersService(ds, settingsService, auditService);
    paymentsService = new PaymentsService(ds, settingsService, auditService);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
    await rm(tempDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    process.env.SEPAY_API_KEY = TEST_SEPAY_KEY;
    process.env.PAYMENT_BANK_CODE = 'MB';
    process.env.PAYMENT_BANK_NAME = 'MB Bank';
    process.env.PAYMENT_ACCOUNT_NUMBER = '0962835015';
    process.env.PAYMENT_ACCOUNT_NAME = 'LENA LE';

    await ds.getRepository(PaymentTransaction).clear();
    await ds.getRepository(PaymentCode).clear();
    await ds.getRepository(OrderStatusHistory).clear();
    await ds.getRepository(OrderItem).clear();
    await ds.getRepository(Order).clear();
    await ds.getRepository(AuditLog).clear();

    // Khôi phục tất cả món về còn hàng & phí ship mặc định 45.000đ
    await ds
      .getRepository(Product)
      .createQueryBuilder()
      .update(Product)
      .set({ isAvailable: true })
      .execute();
    await settingsService.updateOperationalSettings(
      {
        shippingFee: 45000,
        paymentTimeoutMinutes: 15,
        blockedDeliveryDates: ['2027-01-15'],
      },
      TEST_ADMIN,
    );
    seededProducts = await ds
      .getRepository(Product)
      .find({ order: { id: 'ASC' } });
  });

  function makeValidOrderDto(overrides: Record<string, unknown> = {}) {
    return {
      customerName: 'Nguyễn Minh Anh',
      customerPhone: '+84 912.345.678',
      province: 'Hà Nội',
      district: 'Quận Hà Đông',
      ward: 'Phường Văn Quán',
      addressDetail: 'Số 18 Nguyễn Khuyến',
      deliveryDate: VALID_DELIVERY_DATE,
      items: [
        {
          productId: seededProducts[0].id,
          quantity: 2,
          lineNote: 'Cắt lát sẵn',
        },
        {
          productId: seededProducts[0].id,
          quantity: 1,
          lineNote: 'Để nguyên đòn biếu',
        },
      ],
      ...overrides,
    };
  }

  it('creates Hanoi order with distinct lineNotes, server shipping snapshot, rejects invalid dates/locations/prices, and deduplicates concurrent requests (AT-01, AT-05, AT-06, AT-22, EDGE-17..30, EDGE-84)', async () => {
    // AT-01: Đặt đơn hợp lệ (cùng món khác lineNote thành 2 dòng riêng)
    const created = await ordersService.createOrder(
      makeValidOrderDto({ idempotencyKey: 'idem-001' }),
      { ip: '1.1.1.1' },
      FIXED_NOW,
    );

    const p0Price = Number(seededProducts[0].price);
    expect(created.status).toBe('PENDING_PAYMENT');
    expect(created.customerPhone).toBe('0912345678');
    expect(created.subtotal).toBe(p0Price * 3);
    expect(created.shippingFee).toBe(45000);
    expect(created.totalAmount).toBe(p0Price * 3 + 45000);
    expect(created.items).toHaveLength(2);
    expect(created.paymentCode).toMatch(/^OMNI[A-Z0-9]{10}$/);
    expect(created.paymentCode).not.toBe(created.orderCode);
    expect(created.qrImageUrl).toContain(`amount=${created.totalAmount}`);
    expect(created.qrImageUrl).toContain(`addInfo=${created.paymentCode}`);

    // AT-22 & EDGE-84: Gửi trùng đồng thời cùng idempotencyKey hoặc cùng SĐT + giỏ trong 60s -> chỉ 1 đơn
    const [dup1, dup2] = await Promise.all([
      ordersService.createOrder(
        makeValidOrderDto({ idempotencyKey: 'idem-001' }),
        { ip: '1.1.1.1' },
        new Date(FIXED_NOW.getTime() + 10_000),
      ),
      ordersService.createOrder(
        makeValidOrderDto(),
        { ip: '1.1.1.1' },
        new Date(FIXED_NOW.getTime() + 15_000),
      ),
    ]);
    expect(dup1.orderCode).toBe(created.orderCode);
    expect(dup1.reused).toBe(true);
    expect(dup2.orderCode).toBe(created.orderCode);
    expect(dup2.reused).toBe(true);
    expect(await ds.getRepository(Order).count()).toBe(1);

    // AT-05: Từ chối ngày hôm nay, quá 14 ngày, ngày bị chặn, ngoài Hà Nội, SĐT sai
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({ deliveryDate: '2027-01-10' }),
        {},
        FIXED_NOW,
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({ deliveryDate: '2027-01-25' }),
        {},
        FIXED_NOW,
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({ deliveryDate: '2027-01-15' }),
        {},
        FIXED_NOW,
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({ province: 'TP. Hồ Chí Minh' }),
        {},
        FIXED_NOW,
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({ district: 'Quận 1', ward: 'Phường Bến Nghé' }),
        {},
        FIXED_NOW,
      ),
    ).rejects.toThrow(BadRequestException);

    // EDGE-18: Lệch giá so với client -> 409 PRICE_CHANGED
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({
          customerPhone: '0988777666',
          items: [
            {
              productId: seededProducts[0].id,
              quantity: 1,
              expectedUnitPrice: p0Price - 10000,
            },
          ],
        }),
        {},
        FIXED_NOW,
      ),
    ).rejects.toThrow(ConflictException);

    // AT-06: Đổi phí ship 45.000 -> 60.000 chỉ áp dụng đơn mới, đơn cũ giữ snapshot 45.000
    await settingsService.updateOperationalSettings(
      { shippingFee: 60000 },
      TEST_ADMIN,
    );
    const orderB = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0988777666',
        items: [{ productId: seededProducts[1].id, quantity: 1 }],
      }),
      {},
      FIXED_NOW,
    );
    expect(orderB.shippingFee).toBe(60000);
    const reloadedA = await ds
      .getRepository(Order)
      .findOneByOrFail({ id: created.id });
    expect(Number(reloadedA.shippingFee)).toBe(45000);
  });

  it('processes SePay webhook securely, handles idempotency/concurrent webhooks, unmatched transactions, and paid-while-OOS (AT-08..11, AT-33, EDGE-01..07, EDGE-16, EDGE-79..80)', async () => {
    const order = await ordersService.createOrder(
      makeValidOrderDto(),
      { ip: '2.2.2.2' },
      FIXED_NOW,
    );

    // AT-10 & EDGE-02: Sai API key -> 401
    await expect(
      paymentsService.handleSePayWebhook(
        {
          id: 'TX-BAD-AUTH',
          transferAmount: order.totalAmount,
          content: `CK ${order.paymentCode}`,
        },
        'Apikey wrong-key',
        undefined,
        FIXED_NOW,
      ),
    ).rejects.toThrow(UnauthorizedException);

    // AT-11 & EDGE-03/04: Sai số tiền và sai mã thanh toán -> UNMATCHED, đơn không đổi
    const wrongAmtRes = await paymentsService.handleSePayWebhook(
      {
        id: 'TX-WRONG-AMT',
        transferAmount: order.totalAmount - 1000,
        content: `Thanh toan ${order.paymentCode}`,
      },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      new Date(FIXED_NOW.getTime() + 60_000),
    );
    expect(wrongAmtRes.status).toBe('UNMATCHED');

    const wrongCodeRes = await paymentsService.handleSePayWebhook(
      {
        id: 'TX-WRONG-CODE',
        transferAmount: order.totalAmount,
        content: 'Chuyen khoan khong ghi ma',
      },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      new Date(FIXED_NOW.getTime() + 61_000),
    );
    expect(wrongCodeRes.status).toBe('UNMATCHED');

    // AT-08, AT-09, AT-33, EDGE-80: Gửi đồng thời 2 webhook giống hệt nhau (cùng gatewayTransactionId)
    const [wh1, wh2] = await Promise.all([
      paymentsService.handleSePayWebhook(
        {
          id: 'TX-VALID-001',
          transferAmount: order.totalAmount,
          content: `Khach CK ${order.paymentCode} cam on`,
        },
        `Apikey ${TEST_SEPAY_KEY}`,
        undefined,
        new Date(FIXED_NOW.getTime() + 120_000),
      ),
      paymentsService.handleSePayWebhook(
        {
          id: 'TX-VALID-001',
          transferAmount: order.totalAmount,
          content: `Khach CK ${order.paymentCode} cam on`,
        },
        `Apikey ${TEST_SEPAY_KEY}`,
        undefined,
        new Date(FIXED_NOW.getTime() + 120_000),
      ),
    ]);
    expect(wh1.ok && wh2.ok).toBe(true);
    expect([wh1.duplicated, wh2.duplicated].filter(Boolean)).toHaveLength(1);

    const paidOrder = await ds
      .getRepository(Order)
      .findOneByOrFail({ id: order.id });
    expect(paidOrder.status).toBe('PAID');

    // EDGE-10 & EDGE-79: Khách chuyển lần 2 (khác gatewayTransactionId) cho cùng đơn đã PAID -> UNMATCHED
    const doublePayRes = await paymentsService.handleSePayWebhook(
      {
        id: 'TX-DOUBLE-PAY',
        transferAmount: order.totalAmount,
        content: `CK lan 2 ${order.paymentCode}`,
      },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      new Date(FIXED_NOW.getTime() + 180_000),
    );
    expect(doublePayRes.status).toBe('UNMATCHED');

    // EDGE-16 & PAY-14: Xử lý giao dịch UNMATCHED bắt buộc ghi chú
    const unmatchedList = await paymentsService.listUnmatchedTransactions({
      handled: 'false',
    });
    expect(unmatchedList.total).toBe(3);
    await expect(
      paymentsService.markUnmatchedHandled(
        unmatchedList.items[0].id,
        '  ',
        TEST_ADMIN,
      ),
    ).rejects.toThrow(BadRequestException);
    const handled = await paymentsService.markUnmatchedHandled(
      unmatchedList.items[0].id,
      'Đã gọi khách và chuyển hoàn lại 100% qua MB Bank.',
      TEST_ADMIN,
    );
    expect(handled.handledNote).toContain('chuyển hoàn');

    // EDGE-07 & PAY-07: Món bị tắt còn hàng đúng lúc khách trả tiền -> ghi MATCHED & chuyển thẳng OUT_OF_STOCK
    const order2 = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0977111222',
        items: [{ productId: seededProducts[2].id, quantity: 1 }],
      }),
      { ip: '2.2.2.3' },
      FIXED_NOW,
    );
    await ds
      .getRepository(Product)
      .update({ id: seededProducts[2].id }, { isAvailable: false });

    const oosWh = await paymentsService.handleSePayWebhook(
      {
        id: 'TX-PAID-OOS',
        transferAmount: order2.totalAmount,
        content: `CK ${order2.paymentCode}`,
      },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      new Date(FIXED_NOW.getTime() + 60_000),
    );
    expect(oosWh.status).toBe('MATCHED');
    expect(oosWh.orderStatus).toBe('OUT_OF_STOCK');
  });

  it('handles expiry, Reload QR concurrency, SUPERSEDED old QR, and CONC-07 on-time webhook winning over expiry job (AT-07, AT-29..32, EDGE-06, EDGE-32, EDGE-77..82, EDGE-88)', async () => {
    const order = await ordersService.createOrder(
      makeValidOrderDto(),
      { ip: '3.3.3.1' },
      FIXED_NOW,
    );
    const firstPaymentCode = order.paymentCode!;

    // Quá hạn 16 phút -> 2 worker job hết hạn chạy đồng thời chỉ hết hạn 1 lần (AT-07, EDGE-88)
    const after16m = new Date(FIXED_NOW.getTime() + 16 * 60 * 1000);
    const [exp1, exp2] = await Promise.all([
      paymentsService.expireOverdueOrders(after16m),
      paymentsService.expireOverdueOrders(after16m),
    ]);
    expect(exp1 + exp2).toBe(1);

    const statusExpired = await paymentsService.getPublicPaymentStatus(
      order.orderCode,
      after16m,
    );
    expect(statusExpired.status).toBe('CANCELLED_UNPAID');
    expect(statusExpired.statusReason).toBe('PAYMENT_TIMEOUT');
    expect(statusExpired.canReloadQr).toBe(true);

    // AT-29, AT-32, EDGE-81: Bấm "Lấy mã QR mới" 2 lần đồng thời -> chỉ sinh 1 mã mới ACTIVE, qrReloadCount = 1
    const reloadTime = new Date(FIXED_NOW.getTime() + 17 * 60 * 1000);
    const [r1, r2] = await Promise.all([
      paymentsService.reloadQr(order.orderCode, reloadTime),
      paymentsService.reloadQr(order.orderCode, reloadTime),
    ]);
    expect(r1.status).toBe('PENDING_PAYMENT');
    expect(r1.paymentCode).toBe(r2.paymentCode);
    expect(r1.paymentCode).not.toBe(firstPaymentCode);
    expect(r1.qrReloadCount).toBe(1);

    const activeCodes = await ds
      .getRepository(PaymentCode)
      .count({ where: { orderId: order.id, status: 'ACTIVE' } });
    expect(activeCodes).toBe(1);

    // AT-30 & EDGE-82: Tiền chuyển bằng mã QR cũ đã SUPERSEDED -> UNMATCHED "Mã QR cũ đã bị thay thế"
    const oldQrWh = await paymentsService.handleSePayWebhook(
      {
        id: 'TX-OLD-QR',
        transferAmount: order.totalAmount,
        content: `CK ${firstPaymentCode}`,
      },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      new Date(reloadTime.getTime() + 60_000),
    );
    expect(oldQrWh.status).toBe('UNMATCHED');
    expect(oldQrWh.reason).toBe('Mã QR cũ đã bị thay thế');

    // Thanh toán bằng mã QR mới -> PAID (AT-29)
    const newQrWh = await paymentsService.handleSePayWebhook(
      {
        id: 'TX-NEW-QR',
        transferAmount: order.totalAmount,
        content: `CK ${r1.paymentCode}`,
      },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      new Date(reloadTime.getTime() + 90_000),
    );
    expect(newQrWh.status).toBe('MATCHED');
    expect(newQrWh.orderStatus).toBe('PAID');

    // AT-31 & EDGE-77 & CONC-07: Job hết hạn chạy trước ở t+16p, nhưng webhook đã nhận ĐÚNG HẠN ở t+14p50s -> webhook thắng!
    const orderConc = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0933444555',
        items: [{ productId: seededProducts[1].id, quantity: 1 }],
      }),
      { ip: '3.3.3.2' },
      FIXED_NOW,
    );
    await paymentsService.expireOverdueOrders(after16m);
    const expiredConc = await ds
      .getRepository(Order)
      .findOneByOrFail({ id: orderConc.id });
    expect(expiredConc.status).toBe('CANCELLED_UNPAID');

    const onTimeWebhookRes = await paymentsService.handleSePayWebhook(
      {
        id: 'TX-CONC07-ONTIME',
        transferAmount: orderConc.totalAmount,
        content: `CK ${orderConc.paymentCode}`,
      },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      new Date(FIXED_NOW.getTime() + 14 * 60 * 1000 + 50_000), // <= expiresAt (15m)
    );
    expect(onTimeWebhookRes.status).toBe('MATCHED');
    expect(onTimeWebhookRes.orderStatus).toBe('PAID');

    // EDGE-32: Món bị tắt còn hàng trước khi thanh toán -> mở trang QR tự chuyển CANCELLED_UNPAID (ITEM_OUT_OF_STOCK) và chặn reload
    const orderOosBeforePay = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0944555666',
        items: [{ productId: seededProducts[3].id, quantity: 1 }],
      }),
      { ip: '3.3.3.3' },
      FIXED_NOW,
    );
    await ds
      .getRepository(Product)
      .update({ id: seededProducts[3].id }, { isAvailable: false });
    const viewOos = await paymentsService.getPublicPaymentStatus(
      orderOosBeforePay.orderCode,
      new Date(FIXED_NOW.getTime() + 60_000),
    );
    expect(viewOos.status).toBe('CANCELLED_UNPAID');
    expect(viewOos.statusReason).toBe('ITEM_OUT_OF_STOCK');
    expect(viewOos.canReloadQr).toBe(false);
    await expect(
      paymentsService.reloadQr(
        orderOosBeforePay.orderCode,
        new Date(FIXED_NOW.getTime() + 70_000),
      ),
    ).rejects.toThrow(ConflictException);
  });

  it('enforces Admin state machine, OOS refund with concurrent double-click guard, NO_SHOW deliveryDate guard, and Public Lookup (AT-12..14, AT-21, AT-27, AT-34, EDGE-38..45, EDGE-70, EDGE-83)', async () => {
    // Tạo 2 đơn và thanh toán cả 2 qua webhook
    const order1 = await ordersService.createOrder(
      makeValidOrderDto({ customerPhone: '0911222333' }),
      { ip: '4.4.4.1' },
      FIXED_NOW,
    );
    const order2 = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0922333444',
        items: [{ productId: seededProducts[1].id, quantity: 1 }],
      }),
      { ip: '4.4.4.2' },
      FIXED_NOW,
    );

    for (const [idx, o] of [order1, order2].entries()) {
      await paymentsService.handleSePayWebhook(
        {
          id: `TX-ADM-${idx}`,
          transferAmount: o.totalAmount,
          content: `CK ${o.paymentCode}`,
        },
        `Apikey ${TEST_SEPAY_KEY}`,
        undefined,
        new Date(FIXED_NOW.getTime() + 60_000),
      );
    }

    // Paid feed cho chuông âm thanh đơn mới (ADM-07)
    const feed = await ordersService.getAdminPaidFeed(FIXED_NOW.toISOString());
    expect(feed.newPaidOrders).toHaveLength(2);
    expect(feed.counts.paid).toBe(2);

    // AT-27: Chặn chuyển sai trạng thái (PAID -> COMPLETED trả 409)
    await expect(
      ordersService.markCompleted(order1.id, 'Hoàn tất vội', TEST_ADMIN),
    ).rejects.toThrow(ConflictException);

    // AT-14 & EDGE-45: NO_SHOW trước ngày giao -> 409
    await expect(
      ordersService.markNoShow(
        order1.id,
        { reason: 'Gọi 2 lần không nghe máy' },
        TEST_ADMIN,
        FIXED_NOW, // 2027-01-10 < deliveryDate 2027-01-12
      ),
    ).rejects.toThrow(ConflictException);

    // PAID -> SHIPPED -> NO_SHOW vào đúng ngày giao (2027-01-12)
    await ordersService.markShipped(order1.id, 'Đã gửi shipper', TEST_ADMIN);
    // EDGE-39: Đã SHIPPED không được bấm Hết hàng -> 409
    await expect(
      ordersService.markOutOfStock(order1.id, {}, TEST_ADMIN),
    ).rejects.toThrow(ConflictException);

    const noShowRes = await ordersService.markNoShow(
      order1.id,
      { reason: 'Gọi 2 lần cách 10 phút không nghe máy' },
      TEST_ADMIN,
      new Date('2027-01-12T08:00:00.000Z'),
    );
    expect(noShowRes.status).toBe('NO_SHOW');

    // AT-12, AT-13, EDGE-40..42, EDGE-83: Luồng Hết hàng & Hoàn tiền đồng thời trên order2
    const oosRes = await ordersService.markOutOfStock(
      order2.id,
      { note: 'Mẻ chả bò sáng nay đã hết', disableProductIds: [seededProducts[1].id] },
      TEST_ADMIN,
    );
    expect(oosRes.status).toBe('OUT_OF_STOCK');
    expect(oosRes.disabledProductIds).toEqual([seededProducts[1].id]);

    // EDGE-40: Chưa nhập đủ 3 trường STK -> chặn 400
    await expect(
      ordersService.markRefundCompleted(order2.id, {}, TEST_ADMIN),
    ).rejects.toThrow(BadRequestException);

    // EDGE-41: Gọi 2 lần không được -> ghi callNote, đơn vẫn ở OUT_OF_STOCK
    await ordersService.updateRefundInfo(
      order2.id,
      { callNote: 'Gọi lần 2 lúc 10:30 không nghe máy, chờ khách phản hồi' },
      TEST_ADMIN,
    );
    const stillOos = await ds
      .getRepository(Order)
      .findOneByOrFail({ id: order2.id });
    expect(stillOos.status).toBe('OUT_OF_STOCK');

    // Khách gọi lại cung cấp STK -> nhập đủ 3 trường -> 2 admin bấm "Đã hoàn tiền" đồng thời -> chỉ 1 thắng (EDGE-83, AT-34)
    await ordersService.updateRefundInfo(
      order2.id,
      {
        refundBankName: 'Vietcombank',
        refundBankAccountNumber: '0123456789',
        refundBankAccountName: 'NGUYEN MINH ANH',
      },
      TEST_ADMIN,
    );

    const refundRace = await Promise.allSettled([
      ordersService.markRefundCompleted(
        order2.id,
        { refundTransactionRef: 'FT270110001' },
        TEST_ADMIN,
      ),
      ordersService.markRefundCompleted(
        order2.id,
        { refundTransactionRef: 'FT270110001' },
        TEST_ADMIN,
      ),
    ]);
    expect(refundRace.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(refundRace.filter((r) => r.status === 'rejected')).toHaveLength(1);

    // AT-21 & EDGE-70: Tra cứu công khai /tra-cuu
    const lookupOk = await ordersService.lookupPublicOrder({
      orderCode: order2.orderCode,
      phone: '0922333444',
    });
    expect(lookupOk.status).toBe('CANCELLED_REFUNDED');
    expect(lookupOk.statusLabel).toBe('Đã hoàn tiền');

    await expect(
      ordersService.lookupPublicOrder({
        orderCode: order2.orderCode,
        phone: '0900000000',
      }),
    ).rejects.toThrow(NotFoundException);

    // ORD-11: Rate limit tối đa 5 đơn PENDING_PAYMENT còn hạn/SĐT -> đơn thứ 6 bị 429
    for (let i = 0; i < 5; i++) {
      await ordersService.createOrder(
        makeValidOrderDto({
          customerPhone: '0955666777',
          addressDetail: `Số ${10 + i} Trần Phú`,
          items: [{ productId: seededProducts[0].id, quantity: 1 }],
        }),
        { ip: `5.5.5.${i + 1}` },
        FIXED_NOW,
      );
    }
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({
          customerPhone: '0955666777',
          addressDetail: 'Số 99 Trần Phú',
          items: [{ productId: seededProducts[0].id, quantity: 1 }],
        }),
        { ip: '5.5.5.99' },
        FIXED_NOW,
      ),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });
  });

  it('sampled property: payment code extraction and order money conservation invariants hold across 100 samples', async () => {
    // Property 1: Mọi mã sinh bởi generateUniquePaymentCode luôn được tách chính xác giữa chuỗi nhiễu ngân hàng,
    // kể cả khi ngân hàng lặp lại đúng mã đó, nhưng bị từ chối khi chứa >= 2 mã khác nhau hoặc mã ngắn hơn 8 ký tự.
    const seen = new Set<string>();
    for (let i = 0; i < 100; i++) {
      const code = generateUniquePaymentCode();
      expect(code).toMatch(/^OMNI[A-Z0-9]{10}$/);
      expect(seen.has(code)).toBe(false);
      seen.add(code);

      expect(extractPaymentCodeToken(`MBVCB.12345.${code}.CT TU 0987`)).toBe(code);
      expect(extractPaymentCodeToken(`FT270110_${code}_CK`)).toBe(code);
      expect(extractPaymentCodeToken(`ck ${code.toLowerCase()} ${code}`)).toBe(code);
      expect(extractPaymentCodeToken(`CK ${code.slice(0, 8)}`)).toBeNull(); // quá ngắn (chỉ 4 ký tự sau OMNI)
      const other = generateUniquePaymentCode();
      expect(extractPaymentCodeToken(`${code} ${other}`)).toBeNull(); // mơ hồ 2 mã khác nhau
    }

    // Property 2: Bảo toàn tiền hàng với các số lượng ngẫu nhiên có kiểm soát (subtotal + shippingFee === totalAmount)
    await settingsService.updateOperationalSettings(
      { shippingFee: 25000 },
      TEST_ADMIN,
    );
    for (let i = 1; i <= 5; i++) {
      const q0 = (i % 3) + 1;
      const q1 = ((i + 1) % 2) + 1;
      const res = await ordersService.createOrder(
        makeValidOrderDto({
          customerPhone: `097700000${i}`,
          addressDetail: `Số ${i} Lý Thường Kiệt`,
          items: [
            { productId: seededProducts[0].id, quantity: q0 },
            { productId: seededProducts[1].id, quantity: q1 },
          ],
        }),
        { ip: `9.9.9.${i}` },
        FIXED_NOW,
      );
      const expectedSubtotal =
        seededProducts[0].price * q0 + seededProducts[1].price * q1;
      expect(res.subtotal).toBe(expectedSubtotal);
      expect(res.shippingFee).toBe(25000);
      expect(res.totalAmount).toBe(expectedSubtotal + 25000);
      expect(res.paymentExpiresAt.getTime()).toBeGreaterThan(FIXED_NOW.getTime());
    }

    // Regression checks từ vòng review độc lập (9 major + 3 minor)
    // 1. Từ chối ngày lịch không có thật (2027-01-99, 2027-02-30)
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({ deliveryDate: '2027-01-99' }),
        { ip: '8.8.8.1' },
        new Date('2027-01-25T02:00:00.000Z'),
      ),
    ).rejects.toThrow(BadRequestException);
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({ deliveryDate: '2027-02-30' }),
        { ip: '8.8.8.2' },
        new Date('2027-02-20T02:00:00.000Z'),
      ),
    ).rejects.toThrow(BadRequestException);

    // 2. Xã ngoại thành Hà Nội đầy đủ (Ba Vì - Xã Minh Châu, Chương Mỹ - Xã Tốt Động) được chấp nhận
    const outerOrderA = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0988111222',
        district: 'Huyện Ba Vì',
        ward: 'Xã Minh Châu',
        addressDetail: 'Thôn 1 Minh Châu',
        items: [{ productId: seededProducts[0].id, quantity: 1 }],
      }),
      { ip: '8.8.8.3' },
      FIXED_NOW,
    );
    const outerOrderB = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0988111333',
        district: 'Huyện Chương Mỹ',
        ward: 'Xã Tốt Động',
        addressDetail: 'Số 12 Tốt Động',
        items: [{ productId: seededProducts[1].id, quantity: 1 }],
      }),
      { ip: '8.8.8.4' },
      FIXED_NOW,
    );

    // 3. Không phân biệt hoa/thường orderCode ở trang thanh toán
    const lowerStatus = await paymentsService.getPublicPaymentStatus(
      outerOrderA.orderCode.toLowerCase(),
      FIXED_NOW,
    );
    expect(lowerStatus.orderCode).toBe(outerOrderA.orderCode);

    // 4. Webhook từ chối boolean transferAmount: true (400)
    await expect(
      paymentsService.handleSePayWebhook(
        {
          id: 'TX-BOOL-1',
          transferAmount: true as unknown as number,
          content: `CK ${outerOrderA.paymentCode}`,
        },
        `Apikey ${TEST_SEPAY_KEY}`,
        undefined,
        FIXED_NOW,
      ),
    ).rejects.toThrow(BadRequestException);

    // 5. 2 webhook đồng thời cho 2 đơn KHÁC NHAU (kèm nội dung phân tách bằng dấu _) trên SQLite đều thành công
    const paidAtT = new Date(FIXED_NOW.getTime() + 10_000);
    const [whA, whB] = await Promise.all([
      paymentsService.handleSePayWebhook(
        {
          id: 'TX-CONC-A',
          transferAmount: outerOrderA.totalAmount,
          content: `FT270110_${outerOrderA.paymentCode}_CK`,
        },
        `Apikey ${TEST_SEPAY_KEY}`,
        undefined,
        paidAtT,
      ),
      paymentsService.handleSePayWebhook(
        {
          id: 'TX-CONC-B',
          transferAmount: outerOrderB.totalAmount,
          content: `FT270110_${outerOrderB.paymentCode}_CK`,
        },
        `Apikey ${TEST_SEPAY_KEY}`,
        undefined,
        paidAtT,
      ),
    ]);
    expect(whA.orderStatus).toBe('PAID');
    expect(whB.orderStatus).toBe('PAID');

    // 6. getAdminPaidFeed không bỏ sót đơn vừa commit sát ranh giới cursor (+50ms)
    const feedRace = await ordersService.getAdminPaidFeed(
      new Date(paidAtT.getTime() + 50).toISOString(),
    );
    expect(feedRace.newPaidOrders.map((o) => o.orderCode)).toContain(
      outerOrderA.orderCode,
    );

    // 7. Lọc cùng ngày from=to theo giờ Việt Nam (2027-01-10) trả đúng đơn tạo lúc 15:00 VN
    const sameDayOrder = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0988111444',
        addressDetail: 'Số 22 Quang Trung',
        items: [{ productId: seededProducts[0].id, quantity: 1 }],
      }),
      { ip: '8.8.8.5' },
      new Date('2027-01-10T08:00:00.000Z'),
    );
    const sameDayList = await ordersService.listAdminOrders({
      from: '2027-01-10',
      to: '2027-01-10',
      q: sameDayOrder.orderCode,
    });
    expect(sameDayList.total).toBe(1);

    // 8. 24h SLA hoàn tiền trong listAdminOrders không bị reset sau khi gọi updateRefundInfo
    await ordersService.markOutOfStock(
      outerOrderA.id,
      { note: 'Hết hàng' },
      TEST_ADMIN,
    );
    await ds
      .getRepository(OrderStatusHistory)
      .createQueryBuilder()
      .update(OrderStatusHistory)
      .set({ createdAt: new Date(Date.now() - 26 * 60 * 60 * 1000) })
      .where('orderId = :orderId AND toStatus = :st', {
        orderId: outerOrderA.id,
        st: 'OUT_OF_STOCK',
      })
      .execute();
    await ordersService.updateRefundInfo(
      outerOrderA.id,
      { callNote: 'Đã gọi lần 1' },
      TEST_ADMIN,
    );
    const oosList = await ordersService.listAdminOrders({
      status: 'OUT_OF_STOCK',
      q: outerOrderA.orderCode,
    });
    expect(oosList.items[0].isRefundOverdue24h).toBe(true);

    // 9. 2 lệnh markUnmatchedHandled đồng thời trên SQLite không bị lỗi transaction
    await paymentsService.handleSePayWebhook(
      { id: 'TX-UNM-RACE-1', transferAmount: 50000, content: 'KHONG CO MA' },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      FIXED_NOW,
    );
    const unmList = await paymentsService.listUnmatchedTransactions({
      handled: 'false',
    });
    const unmId = unmList.items[0].id;
    const handleRace = await Promise.allSettled([
      paymentsService.markUnmatchedHandled(unmId, 'Đã hoàn tay', TEST_ADMIN),
      paymentsService.markUnmatchedHandled(unmId, 'Đã hoàn tay', TEST_ADMIN),
    ]);
    expect(handleRace.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(handleRace.filter((r) => r.status === 'rejected')).toHaveLength(1);

    // 10. 60s dedup & reloadQr khi món vừa hết hàng: đều COMMIT CANCELLED_UNPAID thay vì rollback hoặc trả QR sống
    const oosDedupOrder = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0988111555',
        addressDetail: 'Số 55 Nguyễn Trãi',
        items: [{ productId: seededProducts[2].id, quantity: 1 }],
      }),
      { ip: '8.8.8.6' },
      FIXED_NOW,
    );
    const oosReloadOrder = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0988111666',
        addressDetail: 'Số 66 Nguyễn Trãi',
        items: [{ productId: seededProducts[2].id, quantity: 1 }],
      }),
      { ip: '8.8.8.7' },
      FIXED_NOW,
    );
    await ds
      .getRepository(Product)
      .update({ id: seededProducts[2].id }, { isAvailable: false });

    // Gửi lại đơn trùng trong 60s -> bị chặn 400 và đơn cũ chuyển CANCELLED_UNPAID
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({
          customerPhone: '0988111555',
          addressDetail: 'Số 55 Nguyễn Trãi',
          items: [{ productId: seededProducts[2].id, quantity: 1 }],
        }),
        { ip: '8.8.8.6' },
        new Date(FIXED_NOW.getTime() + 10_000),
      ),
    ).rejects.toThrow(BadRequestException);
    const expiredDedup = await ds
      .getRepository(Order)
      .findOneByOrFail({ id: oosDedupOrder.id });
    expect(expiredDedup.status).toBe('CANCELLED_UNPAID');
    expect(expiredDedup.statusReason).toBe('ITEM_OUT_OF_STOCK');

    // reloadQr quá hạn trên đơn có món hết hàng -> trả 409 VÀ vẫn COMMIT trạng thái CANCELLED_UNPAID + PaymentCode EXPIRED
    await expect(
      paymentsService.reloadQr(
        oosReloadOrder.orderCode,
        new Date(FIXED_NOW.getTime() + 16 * 60 * 1000),
      ),
    ).rejects.toThrow(ConflictException);
    const expiredReload = await ds
      .getRepository(Order)
      .findOneByOrFail({ id: oosReloadOrder.id });
    expect(expiredReload.status).toBe('CANCELLED_UNPAID');
    expect(expiredReload.statusReason).toBe('ITEM_OUT_OF_STOCK');
    const expiredPc = await ds
      .getRepository(PaymentCode)
      .findOneByOrFail({ orderId: oosReloadOrder.id });
    expect(expiredPc.status).toBe('EXPIRED');

    // Regression round 2:
    // 11. Chặn rò rỉ PII chéo giữa 2 khách qua idempotencyKey (NFR-15)
    const victimOrder = await ordersService.createOrder(
      makeValidOrderDto({
        customerName: 'Nạn Nhân A',
        customerPhone: '0911111111',
        addressDetail: 'Số 10 Phố Huế',
        items: [{ productId: seededProducts[0].id, quantity: 1 }],
        idempotencyKey: 'shared-simple-key-123',
      }),
      { ip: '7.7.7.1' },
      FIXED_NOW,
    );
    await expect(
      ordersService.createOrder(
        makeValidOrderDto({
          customerName: 'Khách Khác B',
          customerPhone: '0922222222',
          addressDetail: 'Số 20 Phố Huế',
          items: [{ productId: seededProducts[0].id, quantity: 1 }],
          idempotencyKey: 'shared-simple-key-123',
        }),
        { ip: '7.7.7.2' },
        FIXED_NOW,
      ),
    ).rejects.toThrow(ConflictException);

    // 12. Gửi lại idempotencyKey sau khi đã quá hạn 20 phút -> tự chốt CANCELLED_UNPAID & qrImageUrl = null
    const expiredIdemReplay = await ordersService.createOrder(
      makeValidOrderDto({
        customerName: 'Nạn Nhân A',
        customerPhone: '0911111111',
        addressDetail: 'Số 10 Phố Huế',
        items: [{ productId: seededProducts[0].id, quantity: 1 }],
        idempotencyKey: 'shared-simple-key-123',
      }),
      { ip: '7.7.7.1' },
      new Date(FIXED_NOW.getTime() + 20 * 60 * 1000),
    );
    expect(expiredIdemReplay.orderCode).toBe(victimOrder.orderCode);
    expect(expiredIdemReplay.status).toBe('CANCELLED_UNPAID');
    expect(expiredIdemReplay.statusReason).toBe('PAYMENT_TIMEOUT');
    expect(expiredIdemReplay.qrImageUrl).toBeNull();

    // 13. Webhook từ chối body rỗng, id là object, id > 120 ký tự, số tiền tràn decimal(18,0) -> 400
    for (const badPayload of [
      undefined as unknown as Record<string, unknown>,
      { id: { bad: 1 }, transferAmount: 10000, content: 'x' },
      { id: 'A'.repeat(121), transferAmount: 10000, content: 'x' },
      { id: 'TX-OVERFLOW', transferAmount: '9999999999999999999999', content: 'x' },
    ]) {
      await expect(
        paymentsService.handleSePayWebhook(
          badPayload,
          `Apikey ${TEST_SEPAY_KEY}`,
          undefined,
          FIXED_NOW,
        ),
      ).rejects.toThrow(BadRequestException);
    }

    // 14. Polling sau khi món hết hàng rồi webhook về ĐÚNG HẠN -> MATCHED & OUT_OF_STOCK (PAY-07, EDGE-07)
    //     + reloadQr khi PENDING_PAYMENT còn hạn nhưng món hết -> 409 (PAY-21)
    const pay07Order = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0933444555',
        addressDetail: 'Số 77 Kim Mã',
        items: [{ productId: seededProducts[3].id, quantity: 1 }],
      }),
      { ip: '7.7.7.3' },
      FIXED_NOW,
    );
    const reloadUnexpiredOosOrder = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0933444666',
        addressDetail: 'Số 88 Kim Mã',
        items: [{ productId: seededProducts[3].id, quantity: 1 }],
      }),
      { ip: '7.7.7.4' },
      FIXED_NOW,
    );
    await ds
      .getRepository(Product)
      .update({ id: seededProducts[3].id }, { isAvailable: false });

    await expect(
      paymentsService.reloadQr(
        reloadUnexpiredOosOrder.orderCode,
        new Date(FIXED_NOW.getTime() + 60_000),
      ),
    ).rejects.toThrow(ConflictException);

    const polledOos = await paymentsService.getPublicPaymentStatus(
      pay07Order.orderCode,
      new Date(FIXED_NOW.getTime() + 30_000),
    );
    expect(polledOos.status).toBe('CANCELLED_UNPAID');
    expect(polledOos.statusReason).toBe('ITEM_OUT_OF_STOCK');

    const pay07Wh = await paymentsService.handleSePayWebhook(
      {
        id: 'TX-PAY07-ONTIME',
        transferAmount: pay07Order.totalAmount,
        content: `CK ${pay07Order.paymentCode}`,
      },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      new Date(FIXED_NOW.getTime() + 35_000),
    );
    expect(pay07Wh.status).toBe('MATCHED');
    expect(pay07Wh.orderStatus).toBe('OUT_OF_STOCK');

    // 15. EDGE-78 (reload QR vs webhook mã cũ đồng thời) & EDGE-89 (Hết hàng vs Đã ship đồng thời)
    const edge78Order = await ordersService.createOrder(
      makeValidOrderDto({
        customerPhone: '0933444777',
        addressDetail: 'Số 99 Kim Mã',
        items: [{ productId: seededProducts[0].id, quantity: 1 }],
      }),
      { ip: '7.7.7.5' },
      FIXED_NOW,
    );
    const oldCode78 = edge78Order.paymentCode!;
    const afterExpiry78 = new Date(FIXED_NOW.getTime() + 16 * 60 * 1000);
    const [reload78, wh78] = await Promise.all([
      paymentsService.reloadQr(edge78Order.orderCode, afterExpiry78),
      paymentsService.handleSePayWebhook(
        {
          id: 'TX-EDGE78-OLD',
          transferAmount: edge78Order.totalAmount,
          content: `CK ${oldCode78}`,
        },
        `Apikey ${TEST_SEPAY_KEY}`,
        undefined,
        afterExpiry78,
      ),
    ]);
    expect(reload78.status).toBe('PENDING_PAYMENT');
    expect(wh78.status).toBe('UNMATCHED');

    // Thanh toán bằng mã mới -> thử đua Hết hàng vs Đã ship (EDGE-89): chỉ đúng 1 bên thắng
    await paymentsService.handleSePayWebhook(
      {
        id: 'TX-EDGE89-PAID',
        transferAmount: edge78Order.totalAmount,
        content: `CK ${reload78.paymentCode}`,
      },
      `Apikey ${TEST_SEPAY_KEY}`,
      undefined,
      new Date(afterExpiry78.getTime() + 5_000),
    );
    const race89 = await Promise.allSettled([
      ordersService.markShipped(edge78Order.id, 'Ship', TEST_ADMIN),
      ordersService.markOutOfStock(edge78Order.id, { note: 'Hết' }, TEST_ADMIN),
    ]);
    expect(race89.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(race89.filter((r) => r.status === 'rejected')).toHaveLength(1);

    // 16. EDGE-90: Cơ chế retry tối đa 3 lần khi gặp lỗi PostgreSQL 40001/40P01
    let retryAttempts = 0;
    const mockPgDs = {
      options: { type: 'postgres' },
      transaction: async (fn: (m: unknown) => Promise<string>) => {
        retryAttempts++;
        if (retryAttempts < 3) {
          throw Object.assign(new Error('deadlock detected'), { code: '40P01' });
        }
        return fn({});
      },
    } as unknown as DataSource;
    const retryRes = await runSerializedTransaction(mockPgDs, async () => 'ok');
    expect(retryRes).toBe('ok');
    expect(retryAttempts).toBe(3);
  });
});
