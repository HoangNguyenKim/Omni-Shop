import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from './../src/app.module.js';
import { formatVietnamDate } from './../src/common/env-config.util.js';
import { MailService } from './../src/mail/mail.service.js';

function getTomorrowVietnamDate(): string {
  const today = formatVietnamDate(new Date());
  const [y, m, d] = today.split('-').map((n) => Number.parseInt(n, 10));
  const dt = new Date(Date.UTC(y, m - 1, d + 2));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

describe('OmniShop Backend Security, OTP Auth, Hanoi Orders, QR & Webhook (e2e)', () => {
  let app: INestApplication<App>;
  let tempDir: string;
  let capturedOtp = '';
  const SEPAY_KEY = 'e2e-sepay-secret-key-2027';

  const mockMailService = {
    sendAdminOtpEmail: vi.fn(async (payload: { otpCode: string }) => {
      capturedOtp = payload.otpCode;
      return { deliveredTo: ['owner@example.com'] };
    }),
    sendPriceChangeAlertEmail: vi.fn(async () => true),
    schedulePriceChangeAlert: vi.fn(),
  };

  beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'omnishop-e2e-'));
    delete process.env.DB_OFFLINE_FALLBACK;
    process.env.DB_TYPE = 'sqlite';
    process.env.DB_PATH = join(tempDir, 'e2e.sqlite');
    process.env.ADMIN_USERS = '0962835015:Chủ quán LENA LE';
    process.env.TRUSTED_EMAILS = 'owner@example.com';
    process.env.JWT_SECRET = 'e2e-test-secret-key-2026-long-enough-32';
    process.env.SEPAY_API_KEY = SEPAY_KEY;
    process.env.PAYMENT_BANK_CODE = 'MB';
    process.env.PAYMENT_ACCOUNT_NUMBER = '0962835015';
    process.env.PAYMENT_ACCOUNT_NAME = 'LENA LE';

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue(mockMailService)
      .compile();

    app = moduleFixture.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
    delete process.env.DB_PATH;
    delete process.env.DB_TYPE;
    await rm(tempDir, { recursive: true, force: true });
  });

  it('GET /api returns service health metadata', async () => {
    const res = await request(app.getHttpServer()).get('/api').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.endpoints).toContain('GET /api/settings');
  });

  it('GET /api/orders/:orderCode blocks unauthenticated IDOR enumeration with 401', async () => {
    await request(app.getHttpServer())
      .get('/api/orders/DH-20261127-01-K9F')
      .expect(401);
  });

  it('removes legacy password login & password change routes (AUTH-01)', async () => {
    await request(app.getHttpServer())
      .post('/api/admin/auth/login')
      .send({ username: 'admin', password: 'Admin@123456' })
      .expect(404);

    await request(app.getHttpServer())
      .patch('/api/admin/auth/password')
      .send({ currentPassword: 'a', newPassword: 'b' })
      .expect(404);
  });

  it('runs end-to-end guest order -> QR -> SePay webhook -> lookup -> Admin OTP login -> ship & complete -> logout', async () => {
    // 1. Lấy danh mục Hà Nội & sản phẩm thật từ backend
    const locRes = await request(app.getHttpServer())
      .get('/api/orders/hanoi-locations')
      .expect(200);
    expect(locRes.body.province).toBe('Hà Nội');
    expect(locRes.body.districts.length).toBe(30);

    const productsRes = await request(app.getHttpServer())
      .get('/api/products')
      .expect(200);
    const firstProd = productsRes.body[0];

    // 2. Khách tạo đơn giao Hà Nội
    const deliveryDate = getTomorrowVietnamDate();
    const orderRes = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerName: 'Trần Thanh Bình',
        customerPhone: '0912345678',
        province: 'Hà Nội',
        district: 'Quận Hà Đông',
        ward: 'Phường Văn Quán',
        addressDetail: 'A18TT18 Nguyễn Khuyến',
        deliveryDate,
        items: [{ productId: firstProd.id, quantity: 2, lineNote: 'Cắt lát sẵn' }],
      })
      .expect(201);

    expect(orderRes.body.status).toBe('PENDING_PAYMENT');
    expect(orderRes.body.shippingFee).toBe(45000);
    expect(orderRes.body.paymentCode).toMatch(/^OMNI[A-Z0-9]{10}$/);

    // 2b. Gửi trùng trong 60s trả HTTP 200 kèm reused: true (CONC-11)
    const dupOrderRes = await request(app.getHttpServer())
      .post('/api/orders')
      .send({
        customerName: 'Trần Thanh Bình',
        customerPhone: '0912345678',
        province: 'Hà Nội',
        district: 'Quận Hà Đông',
        ward: 'Phường Văn Quán',
        addressDetail: 'A18TT18 Nguyễn Khuyến',
        deliveryDate,
        items: [{ productId: firstProd.id, quantity: 2, lineNote: 'Cắt lát sẵn' }],
      })
      .expect(200);
    expect(dupOrderRes.body.reused).toBe(true);
    expect(dupOrderRes.body.orderCode).toBe(orderRes.body.orderCode);

    // 3. Trang QR công khai (không phân biệt chữ hoa/thường) trả trạng thái chờ thanh toán & không lộ SĐT khách
    const qrViewRes = await request(app.getHttpServer())
      .get(`/api/payments/orders/${String(orderRes.body.orderCode).toLowerCase()}`)
      .expect(200);
    expect(qrViewRes.body.status).toBe('PENDING_PAYMENT');
    expect(qrViewRes.body.customerPhone).toBeUndefined();

    // 4. Webhook SePay gửi tiền khớp đơn (kèm trường mở rộng của SePay) -> PAID
    const whRes = await request(app.getHttpServer())
      .post('/api/payments/webhook/sepay')
      .set('Authorization', `Apikey ${SEPAY_KEY}`)
      .send({
        id: 987654321,
        gateway: 'MBBank',
        transferType: 'in',
        transferAmount: orderRes.body.totalAmount,
        content: `THANH TOAN ${orderRes.body.paymentCode} CAM ON`,
        accountNumber: '0962835015',
      })
      .expect(200);
    expect(whRes.body.status).toBe('MATCHED');
    expect(whRes.body.orderStatus).toBe('PAID');

    // 5. Khách tra cứu đơn bằng mã đơn + SĐT (/api/orders/lookup)
    const lookupRes = await request(app.getHttpServer())
      .post('/api/orders/lookup')
      .send({ orderCode: orderRes.body.orderCode, phone: '0912345678' })
      .expect(200);
    expect(lookupRes.body.status).toBe('PAID');
    expect(lookupRes.body.statusLabel).toBe('Đã thanh toán – Chờ giao');

    // Sai SĐT -> 404 chung
    await request(app.getHttpServer())
      .post('/api/orders/lookup')
      .send({ orderCode: orderRes.body.orderCode, phone: '0900000000' })
      .expect(404);

    // 6. Đăng nhập Admin bằng SĐT + OTP -> Cookie HttpOnly SameSite=Strict
    await request(app.getHttpServer())
      .post('/api/admin/auth/request-otp')
      .send({ phone: '0962835015' })
      .expect(200);
    expect(capturedOtp).toMatch(/^\d{6}$/);

    const verifyRes = await request(app.getHttpServer())
      .post('/api/admin/auth/verify-otp')
      .send({ phone: '0962835015', code: capturedOtp })
      .expect(200);
    const setCookie = verifyRes.headers['set-cookie'];
    const cookieStr = Array.isArray(setCookie)
      ? setCookie.join(';')
      : String(setCookie);
    expect(cookieStr).toContain('HttpOnly');
    expect(cookieStr).toContain('SameSite=Strict');

    // 7. Admin kiểm tra paid-feed, chi tiết đơn, chuyển Đã ship -> Hoàn tất
    const feedRes = await request(app.getHttpServer())
      .get('/api/admin/orders/paid-feed')
      .set('Cookie', setCookie)
      .expect(200);
    expect(feedRes.body.counts.paid).toBe(1);

    await request(app.getHttpServer())
      .patch(`/api/admin/orders/${orderRes.body.id}/ship`)
      .set('Cookie', setCookie)
      .send({ note: 'Shipper đã nhận đơn' })
      .expect(200);

    await request(app.getHttpServer())
      .patch(`/api/admin/orders/${orderRes.body.id}/complete`)
      .set('Cookie', setCookie)
      .send({ note: 'Giao thành công' })
      .expect(200);

    // 8. Chặn upload SVG giả mạo đuôi .jpg & Đăng xuất
    await request(app.getHttpServer())
      .post('/api/admin/upload')
      .set('Cookie', setCookie)
      .attach(
        'file',
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'),
        { filename: 'evil.jpg', contentType: 'image/jpeg' },
      )
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/admin/auth/logout')
      .set('Cookie', setCookie)
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/admin/orders')
      .set('Cookie', setCookie)
      .expect(401);
  });
});
