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
import { MailService } from './../src/mail/mail.service.js';

describe('OmniShop Backend Security, OTP Auth & Audit API (e2e)', () => {
  let app: INestApplication<App>;
  let tempDir: string;
  let capturedOtp = '';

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
    process.env.JWT_SECRET = 'e2e-test-secret-key-2026';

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

  it('authenticates via Phone + Email OTP, sets HttpOnly SameSite=Strict cookie, logs audit, and blocks SVG upload XSS', async () => {
    // 1. Yêu cầu OTP cho SĐT hợp lệ
    await request(app.getHttpServer())
      .post('/api/admin/auth/request-otp')
      .send({ phone: '0962835015' })
      .expect(200);
    expect(capturedOtp).toMatch(/^\d{6}$/);

    // 2. Xác thực OTP -> cấp cookie phiên HttpOnly + SameSite=Strict
    const verifyRes = await request(app.getHttpServer())
      .post('/api/admin/auth/verify-otp')
      .send({ phone: '0962835015', code: capturedOtp })
      .expect(200);

    expect(verifyRes.body).toEqual({
      phone: '0962835015',
      name: 'Chủ quán LENA LE',
    });

    const setCookie = verifyRes.headers['set-cookie'];
    const cookieStr = Array.isArray(setCookie)
      ? setCookie.join(';')
      : String(setCookie);
    expect(cookieStr).toContain('omnishop_admin_token=');
    expect(cookieStr).toContain('HttpOnly');
    expect(cookieStr).toContain('SameSite=Strict');

    // 3. Kiểm tra /me trả về phiên hợp lệ
    const meRes = await request(app.getHttpServer())
      .get('/api/admin/auth/me')
      .set('Cookie', setCookie)
      .expect(200);
    expect(meRes.body).toEqual({
      authenticated: true,
      phone: '0962835015',
      name: 'Chủ quán LENA LE',
    });

    // 4. Cập nhật cấu hình vận hành (CFG-01..03) và kiểm tra Audit Log (AUD-04)
    const opRes = await request(app.getHttpServer())
      .patch('/api/admin/settings/operations')
      .set('Cookie', setCookie)
      .send({
        shippingFee: 50000,
        paymentTimeoutMinutes: 20,
        blockedDeliveryDates: ['2027-02-06'],
      })
      .expect(200);
    expect(opRes.body.shippingFee).toBe(50000);

    const auditRes = await request(app.getHttpServer())
      .get('/api/admin/audit-logs?action=OPERATIONAL_SETTINGS_UPDATED')
      .set('Cookie', setCookie)
      .expect(200);
    expect(auditRes.body.total).toBeGreaterThanOrEqual(1);

    // 5. Chặn upload SVG giả mạo đuôi .jpg (MENU-08, EDGE-34)
    await request(app.getHttpServer())
      .post('/api/admin/upload')
      .set('Cookie', setCookie)
      .attach(
        'file',
        Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>'),
        { filename: 'evil.jpg', contentType: 'image/jpeg' },
      )
      .expect(400);

    // 6. Đăng xuất thu hồi phiên (AUTH-14)
    await request(app.getHttpServer())
      .post('/api/admin/auth/logout')
      .set('Cookie', setCookie)
      .expect(200);

    await request(app.getHttpServer())
      .get('/api/admin/audit-logs')
      .set('Cookie', setCookie)
      .expect(401);
  });
});
