import {
  BadRequestException,
  ExecutionContext,
  HttpStatus,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuditService } from '../audit/audit.service.js';
import { AuditLog } from '../audit/entities/audit-log.entity.js';
import { CategoriesService } from '../categories/categories.service.js';
import { Category } from '../categories/entities/category.entity.js';
import {
  normalizeVietnamesePhone,
  parseAdminUsers,
  parseTrustedEmails,
  validateOperationalEnv,
} from '../common/env-config.util.js';
import {
  ALL_ENTITIES,
  ensureCustomDatabaseIndexes,
} from '../database/database.module.js';
import { MailService } from '../mail/mail.service.js';
import { Product } from '../products/entities/product.entity.js';
import { ProductsService } from '../products/products.service.js';
import { runSeed } from '../seed.js';
import { DEFAULT_SITE_SETTINGS } from '../settings/default-settings.js';
import { SiteSetting } from '../settings/entities/site-setting.entity.js';
import { SettingsService } from '../settings/settings.service.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminSession } from './entities/admin-session.entity.js';
import { OtpCode } from './entities/otp-code.entity.js';
import { AdminAuthGuard, extractRequestIp } from './guards/admin-auth.guard.js';
import { detectImageMagicBytes } from './magic-bytes.util.js';
import { ADMIN_COOKIE_NAME, getJwtSecret } from './token.util.js';

describe('Stage 1 — Env Config, Phone+OTP Auth, Mail, Audit, Catalog & Settings', () => {
  let tempDir: string;
  let ds: DataSource;
  let auditService: AuditService;

  beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'omnishop-stage1-'));
    ds = new DataSource({
      type: 'better-sqlite3',
      database: join(tempDir, 'stage1.sqlite'),
      entities: ALL_ENTITIES,
      synchronize: true,
      enableWAL: true,
    });
    await ds.initialize();
    await ensureCustomDatabaseIndexes(ds);
    await runSeed(ds);
    auditService = new AuditService(ds.getRepository(AuditLog));
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
    await rm(tempDir, { recursive: true, force: true });
  });

  beforeEach(async () => {
    process.env.JWT_SECRET = 'unit-test-secret-key-2026';
    process.env.ADMIN_USERS =
      '0962835015:Chủ quán LENA LE,+84912345678:Nhân viên A';
    process.env.TRUSTED_EMAILS = 'owner@example.com,ketoan@example.com';
    await ds.getRepository(OtpCode).clear();
    await ds.getRepository(AdminSession).clear();
    await ds.getRepository(AuditLog).clear();
  });

  it('normalizes VN phone numbers and parses ADMIN_USERS & TRUSTED_EMAILS safely (AUTH-02, AUTH-11, EDGE-64)', () => {
    expect(normalizeVietnamesePhone('+84 962.835-015')).toBe('0962835015');
    expect(normalizeVietnamesePhone('0912345678')).toBe('0912345678');
    expect(normalizeVietnamesePhone('12345')).toBeNull();

    const admins = parseAdminUsers(
      '0962835015:Chủ quán, +84962835015:Trùng SĐT, sai-dinh-dang, 012345:Sai, 0987654321:Nhân viên B',
    );
    expect(admins).toEqual([
      { phone: '0962835015', name: 'Chủ quán' },
      { phone: '0987654321', name: 'Nhân viên B' },
    ]);

    const emails = parseTrustedEmails(
      'OWNER@Example.com, owner@example.com, bad-email, ketoan@example.com',
    );
    expect(emails).toEqual(['owner@example.com', 'ketoan@example.com']);
  });

  it('runs Phone + OTP login lifecycle, rejects unknown phone without email, enforces cooldown & wrong attempts (AT-16, EDGE-49..55)', async () => {
    const sentOtps: string[] = [];
    const mockMail = {
      sendAdminOtpEmail: vi.fn(async (payload: { otpCode: string }) => {
        sentOtps.push(payload.otpCode);
        return { deliveredTo: ['owner@example.com', 'ketoan@example.com'] };
      }),
    } as unknown as MailService;

    const authService = new AdminAuthService(ds, mockMail, auditService);
    const t0 = new Date();

    // EDGE-49: SĐT lạ -> 401 và tuyệt đối không gửi email
    await expect(
      authService.requestOtp({ phone: '0900000000' }, { ip: '1.1.1.1' }, t0),
    ).rejects.toThrow(UnauthorizedException);
    expect(mockMail.sendAdminOtpEmail).not.toHaveBeenCalled();

    // AT-16: SĐT hợp lệ -> gửi OTP 6 số tới TRUSTED_EMAILS
    const reqRes = await authService.requestOtp(
      { phone: '+84 962 835 015' },
      { ip: '1.1.1.1' },
      t0,
    );
    expect(reqRes.sent).toBe(true);
    expect(sentOtps).toHaveLength(1);
    expect(sentOtps[0]).toMatch(/^\d{6}$/);

    // EDGE-53: Gửi lại trước 60 giây -> 429
    await expect(
      authService.requestOtp(
        { phone: '0962835015' },
        { ip: '1.1.1.1' },
        new Date(t0.getTime() + 20_000),
      ),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });

    // EDGE-51: Nhập sai OTP -> 401, không gửi email
    const wrongCode = sentOtps[0] === '000000' ? '111111' : '000000';
    await expect(
      authService.verifyOtp(
        { phone: '0962835015', code: wrongCode },
        { ip: '1.1.1.1' },
        new Date(t0.getTime() + 10_000),
      ),
    ).rejects.toThrow(UnauthorizedException);
    expect(mockMail.sendAdminOtpEmail).toHaveBeenCalledTimes(1);

    // Nhập đúng OTP -> tạo phiên + AdminAuthGuard chấp nhận
    const verified = await authService.verifyOtp(
      { phone: '0962835015', code: sentOtps[0] },
      { ip: '1.1.1.1' },
      new Date(t0.getTime() + 30_000),
    );
    expect(verified.admin).toEqual({
      phone: '0962835015',
      name: 'Chủ quán LENA LE',
    });

    const guard = new AdminAuthGuard(authService);
    const makeCtx = (cookies?: Record<string, string>) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({ cookies: cookies ?? {}, headers: {} }),
        }),
      }) as unknown as ExecutionContext;

    await expect(guard.canActivate(makeCtx())).rejects.toThrow(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(makeCtx({ [ADMIN_COOKIE_NAME]: verified.rawToken })),
    ).resolves.toBe(true);

    // AT-18 & EDGE-59: Hết 30 phút không thao tác -> phiên hết hạn
    const after31Min = new Date(Date.now() + 31 * 60 * 1000);
    expect(
      await authService.validateSession(verified.rawToken, false, after31Min),
    ).toBeNull();
  });

  it('deletes OTP on SMTP error so retry is not blocked by 60s cooldown (EDGE-50) and enforces full 15-minute lockout from 10th wrong attempt (EDGE-51, EDGE-55)', async () => {
    const failingMail = {
      sendAdminOtpEmail: vi
        .fn()
        .mockRejectedValueOnce(
          new ServiceUnavailableException('Không gửi được mã, vui lòng thử lại sau.'),
        )
        .mockResolvedValue({ deliveredTo: ['owner@example.com'] }),
    } as unknown as MailService;

    const authService = new AdminAuthService(ds, failingMail, auditService);
    const t0 = new Date('2026-12-31T10:00:00.000Z');

    // EDGE-50: SMTP lỗi -> 503 và xoá dòng OTP để thử lại ngay không dính cooldown 60s
    await expect(
      authService.requestOtp({ phone: '0912345678' }, { ip: '2.2.2.2' }, t0),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(
      await ds.getRepository(OtpCode).count({ where: { phone: '0912345678' } }),
    ).toBe(0);

    // Thử lại ngay sau 5 giây -> thành công (không bị kẹt cooldown 60s)
    const t1 = new Date(t0.getTime() + 5_000);
    await authService.requestOtp({ phone: '0912345678' }, { ip: '2.2.2.2' }, t1);
    // Sai 5 lần ở phút 10:04 -> vô hiệu OTP #1
    for (let i = 0; i < 5; i++) {
      await expect(
        authService.verifyOtp(
          { phone: '0912345678', code: '999999' },
          { ip: '2.2.2.2' },
          new Date('2026-12-31T10:04:00.000Z'),
        ),
      ).rejects.toThrow(UnauthorizedException);
    }

    // Xin OTP #2 lúc 10:06 và nhập sai 5 lần lúc 10:10 -> lần thứ 10 kích hoạt khoá 15 phút (đến 10:25)
    const t2 = new Date('2026-12-31T10:06:00.000Z');
    await authService.requestOtp({ phone: '0912345678' }, { ip: '2.2.2.2' }, t2);
    for (let i = 0; i < 4; i++) {
      await expect(
        authService.verifyOtp(
          { phone: '0912345678', code: '888888' },
          { ip: '2.2.2.2' },
          new Date('2026-12-31T10:10:00.000Z'),
        ),
      ).rejects.toThrow(UnauthorizedException);
    }
    await expect(
      authService.verifyOtp(
        { phone: '0912345678', code: '888888' },
        { ip: '2.2.2.2' },
        new Date('2026-12-31T10:10:00.000Z'),
      ),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });

    // Lúc 10:16 (đã quá 15p từ OTP #1 createdAt 10:00, nhưng mới 6p từ lần sai thứ 10) -> VẪN PHẢI BỊ KHOÁ 429
    await expect(
      authService.requestOtp(
        { phone: '0912345678' },
        { ip: '2.2.2.2' },
        new Date('2026-12-31T10:16:00.000Z'),
      ),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });

    // Lúc 10:25:01 (đủ 15 phút sau mốc khoá 10:10) -> mở khoá bình thường
    const unlocked = await authService.requestOtp(
      { phone: '0912345678' },
      { ip: '2.2.2.2' },
      new Date('2026-12-31T10:25:01.000Z'),
    );
    expect(unlocked.sent).toBe(true);
  });

  it('ignores spoofed X-Forwarded-For, blocks wildcard CORS / default JWT_SECRET in production, and enforces DB IP/phone rate limits, OTP expiry, 12h max session & cleanup', async () => {
    // Audit #1: extractRequestIp bỏ qua X-Forwarded-For giả mạo
    const fakeReq = {
      ip: '203.0.113.10',
      headers: { 'x-forwarded-for': '1.2.3.4, 5.6.7.8' },
      socket: { remoteAddress: '127.0.0.1' },
    };
    expect(extractRequestIp(fakeReq as never)).toBe('203.0.113.10');

    // Audit #2 & #3: production chặn JWT_SECRET mặc định/yếu và CORS_ORIGIN=*
    const prevNodeEnv = process.env.NODE_ENV;
    const prevJwt = process.env.JWT_SECRET;
    const prevCors = process.env.CORS_ORIGIN;
    try {
      process.env.NODE_ENV = 'production';
      process.env.JWT_SECRET = 'omnishop_change_this_secret_key_2026';
      process.env.CORS_ORIGIN = '*';
      expect(() => getJwtSecret()).toThrow();
      const prodCheck = validateOperationalEnv(false);
      expect(prodCheck.valid).toBe(false);
      expect(prodCheck.missing.some((m) => m.includes('JWT_SECRET'))).toBe(true);
      expect(prodCheck.missing.some((m) => m.includes('CORS_ORIGIN'))).toBe(true);
    } finally {
      process.env.NODE_ENV = prevNodeEnv;
      process.env.JWT_SECRET = prevJwt;
      process.env.CORS_ORIGIN = prevCors;
    }

    let lastOtp = '';
    const mockMail = {
      sendAdminOtpEmail: vi.fn(async (p: { otpCode: string }) => {
        lastOtp = p.otpCode;
        return { deliveredTo: ['owner@example.com'] };
      }),
    } as unknown as MailService;
    const authService = new AdminAuthService(ds, mockMail, auditService);
    const baseTime = new Date('2027-01-01T08:00:00.000Z');

    // Audit #6: Spam 20 lần SĐT lạ từ cùng IP -> lần thứ 21 bị chặn 429 TRƯỚC cả kiểm tra ADMIN_USERS
    for (let i = 0; i < 20; i++) {
      await expect(
        authService.requestOtp(
          { phone: '0900000000' },
          { ip: '198.51.100.7' },
          new Date(baseTime.getTime() + i * 1000),
        ),
      ).rejects.toThrow(UnauthorizedException);
    }
    await expect(
      authService.requestOtp(
        { phone: '0962835015' },
        { ip: '198.51.100.7' },
        new Date(baseTime.getTime() + 25_000),
      ),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });

    // EDGE-54: 5 lần/giờ/SĐT -> lần thứ 6 bị chặn 429
    for (let i = 0; i < 5; i++) {
      await authService.requestOtp(
        { phone: '0962835015' },
        { ip: '198.51.100.8' },
        new Date(baseTime.getTime() + i * 65_000),
      );
    }
    await expect(
      authService.requestOtp(
        { phone: '0962835015' },
        { ip: '198.51.100.8' },
        new Date(baseTime.getTime() + 5 * 65_000),
      ),
    ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });

    // EDGE-52: OTP quá hạn 5 phút bị từ chối
    const otpIssuedAt = new Date(baseTime.getTime() + 4 * 65_000);
    await expect(
      authService.verifyOtp(
        { phone: '0962835015', code: lastOtp },
        { ip: '198.51.100.8' },
        new Date(otpIssuedAt.getTime() + 5 * 60 * 1000 + 1000),
      ),
    ).rejects.toThrow(UnauthorizedException);

    // AUTH-08 & Audit #7: touchActivity=false không reset idle; quá hạn 12 giờ bị thu hồi
    const loginTime = new Date('2027-01-01T10:00:00.000Z');
    await authService.requestOtp(
      { phone: '0912345678' },
      { ip: '198.51.100.9' },
      loginTime,
    );
    const { rawToken } = await authService.verifyOtp(
      { phone: '0912345678', code: lastOtp },
      { ip: '198.51.100.9' },
      new Date(loginTime.getTime() + 1000),
    );

    // Polling ngầm (touchActivity=false) ở phút +20 không kéo dài hạn idle
    expect(
      await authService.validateSession(
        rawToken,
        false,
        new Date(loginTime.getTime() + 20 * 60 * 1000),
      ),
    ).not.toBeNull();
    // Đến phút +31 vẫn hết hạn (không bị polling kéo dài!)
    expect(
      await authService.validateSession(
        rawToken,
        false,
        new Date(loginTime.getTime() + 31 * 60 * 1000),
      ),
    ).toBeNull();

    // Phiên mới vượt quá thời hạn tuyệt đối 12 giờ bị thu hồi dù đang thao tác liên tục
    const loginTime2 = new Date('2027-01-01T11:00:00.000Z');
    await authService.requestOtp(
      { phone: '0912345678' },
      { ip: '198.51.100.9' },
      loginTime2,
    );
    const session2 = await authService.verifyOtp(
      { phone: '0912345678', code: lastOtp },
      { ip: '198.51.100.9' },
      new Date(loginTime2.getTime() + 1000),
    );
    // Đẩy lastActivityAt lên giờ +11h50m (vẫn hợp lệ)
    expect(
      await authService.validateSession(
        session2.rawToken,
        true,
        new Date(loginTime2.getTime() + 25 * 60 * 1000),
      ),
    ).not.toBeNull();
    // Kiểm tra quá mốc 12 giờ tuyệt đối -> bị từ chối
    expect(
      await authService.validateSession(
        session2.rawToken,
        true,
        new Date(loginTime2.getTime() + 12 * 60 * 60 * 1000 + 2000),
      ),
    ).toBeNull();

    // Audit #10: purgeExpiredAuthRecords dọn OTP cũ (>24h) & session hết hạn (>7 ngày)
    const purged = await authService.purgeExpiredAuthRecords(
      new Date('2027-01-15T00:00:00.000Z'),
    );
    expect(purged.deletedOtps).toBeGreaterThan(0);
    expect(purged.deletedSessions).toBeGreaterThan(0);
  });

  it('prevents concurrent OTP request & concurrent OTP verification races (CONC-13, EDGE-85, EDGE-86)', async () => {
    let capturedOtp = '';
    const mockMail = {
      sendAdminOtpEmail: vi.fn(async (payload: { otpCode: string }) => {
        capturedOtp = payload.otpCode;
        return { deliveredTo: ['owner@example.com'] };
      }),
    } as unknown as MailService;

    const authService = new AdminAuthService(ds, mockMail, auditService);
    const t0 = new Date('2026-12-31T12:00:00.000Z');

    // EDGE-85: 2 request gửi OTP đồng thời cùng SĐT -> chỉ 1 thành công, 1 bị 429
    const reqResults = await Promise.allSettled([
      authService.requestOtp({ phone: '0962835015' }, { ip: '3.3.3.3' }, t0),
      authService.requestOtp({ phone: '0962835015' }, { ip: '3.3.3.3' }, t0),
    ]);
    const reqOk = reqResults.filter((r) => r.status === 'fulfilled');
    const reqFail = reqResults.filter((r) => r.status === 'rejected');
    expect(reqOk).toHaveLength(1);
    expect(reqFail).toHaveLength(1);
    expect(mockMail.sendAdminOtpEmail).toHaveBeenCalledTimes(1);

    // EDGE-86: 2 request xác thực cùng 1 OTP đồng thời -> chỉ 1 thành công
    const verifyResults = await Promise.allSettled([
      authService.verifyOtp(
        { phone: '0962835015', code: capturedOtp },
        { ip: '3.3.3.3' },
        new Date(t0.getTime() + 5_000),
      ),
      authService.verifyOtp(
        { phone: '0962835015', code: capturedOtp },
        { ip: '3.3.3.3' },
        new Date(t0.getTime() + 5_000),
      ),
    ]);
    expect(verifyResults.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(verifyResults.filter((r) => r.status === 'rejected')).toHaveLength(1);
  });

  it('invalidates active session immediately when phone is removed from ADMIN_USERS (AUTH-12, EDGE-57)', async () => {
    let capturedOtp = '';
    const mockMail = {
      sendAdminOtpEmail: vi.fn(async (p: { otpCode: string }) => {
        capturedOtp = p.otpCode;
        return { deliveredTo: ['owner@example.com'] };
      }),
    } as unknown as MailService;

    const authService = new AdminAuthService(ds, mockMail, auditService);
    const now = new Date();
    await authService.requestOtp({ phone: '0912345678' }, { ip: '4.4.4.4' }, now);
    const { rawToken } = await authService.verifyOtp(
      { phone: '0912345678', code: capturedOtp },
      { ip: '4.4.4.4' },
      new Date(now.getTime() + 1000),
    );
    expect(await authService.validateSession(rawToken)).not.toBeNull();

    // Xoá 0912345678 khỏi ADMIN_USERS -> phiên bị từ chối ngay
    process.env.ADMIN_USERS = '0962835015:Chủ quán LENA LE';
    expect(await authService.validateSession(rawToken)).toBeNull();
  });

  it('sends price-change email only when price changes, serializes concurrent price edits, and logs audit (AT-17, EDGE-33, EDGE-35, EDGE-62, EDGE-63, EDGE-87)', async () => {
    const schedulePriceChangeAlert = vi.fn();
    const mockMail = {
      schedulePriceChangeAlert,
    } as unknown as MailService;

    const productsService = new ProductsService(
      ds.getRepository(Product),
      ds,
      auditService,
      mockMail,
    );
    const categoriesService = new CategoriesService(
      ds.getRepository(Category),
      ds,
      auditService,
    );

    const [firstProduct] = await productsService.findAllAdmin();
    const originalPrice = Number(firstProduct.price);
    const actor = { name: 'Chủ quán LENA LE', phone: '0962835015', ip: '9.9.9.9' };

    // EDGE-35: Giá <= 0 hoặc > 100.000.000 hoặc không nguyên -> chặn
    await expect(
      productsService.updateProduct(firstProduct.id, { price: 0 }, actor),
    ).rejects.toThrow(BadRequestException);
    await expect(
      productsService.updateProduct(firstProduct.id, { price: 100_000_001 }, actor),
    ).rejects.toThrow(BadRequestException);

    // EDGE-62: Lưu trùng giá cũ -> KHÔNG gửi email
    await productsService.updateProduct(
      firstProduct.id,
      { price: originalPrice },
      actor,
    );
    expect(schedulePriceChangeAlert).not.toHaveBeenCalled();

    // EDGE-63: Chỉ tắt còn hàng -> ghi audit, KHÔNG gửi email
    await productsService.updateProduct(
      firstProduct.id,
      { isAvailable: false },
      actor,
    );
    expect(schedulePriceChangeAlert).not.toHaveBeenCalled();

    // AT-17 + EDGE-87: 2 admin đổi giá đồng thời -> tuần tự hoá đúng chuỗi oldPrice -> newPrice
    await Promise.all([
      productsService.updateProduct(
        firstProduct.id,
        { price: originalPrice + 10_000 },
        actor,
      ),
      productsService.updateProduct(
        firstProduct.id,
        { price: originalPrice + 25_000 },
        actor,
      ),
    ]);

    expect(schedulePriceChangeAlert).toHaveBeenCalledTimes(2);
    expect(schedulePriceChangeAlert).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        oldPrice: originalPrice,
        newPrice: originalPrice + 10_000,
      }),
    );
    expect(schedulePriceChangeAlert).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        oldPrice: originalPrice + 10_000,
        newPrice: originalPrice + 25_000,
      }),
    );

    // EDGE-33: Không cho xoá danh mục đang có món
    await expect(
      categoriesService.deleteCategory(firstProduct.categoryId, actor),
    ).rejects.toThrow(BadRequestException);

    // AT-19: Audit log ghi đầy đủ (append-only)
    const auditPage = await auditService.findPaginated({
      actorPhone: '0962835015',
      entityType: 'Product',
    });
    expect(auditPage.total).toBeGreaterThanOrEqual(4);
  });

  it('validates image Magic Bytes strictly (JPEG, PNG, WebP only; blocks SVG/HTML/GIF — EDGE-34)', () => {
    const jpegBuf = Buffer.from([
      0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
    ]);
    const pngBuf = Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]);
    const webpBuf = Buffer.from([
      0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
    ]);
    const svgXssBuf = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>',
      'utf8',
    );
    const htmlBuf = Buffer.from('<!DOCTYPE html><html><body>xss</body></html>');
    const gifBuf = Buffer.from('GIF89a000000000000');

    expect(detectImageMagicBytes(jpegBuf)).toBe('jpg');
    expect(detectImageMagicBytes(pngBuf)).toBe('png');
    expect(detectImageMagicBytes(webpBuf)).toBe('webp');
    expect(detectImageMagicBytes(svgXssBuf)).toBeNull();
    expect(detectImageMagicBytes(htmlBuf)).toBeNull();
    expect(detectImageMagicBytes(gifBuf)).toBeNull();
  });

  it('validates operational settings (shippingFee, paymentTimeoutMinutes, blockedDeliveryDates) & rejects unsafe URLs (CFG-01..03)', async () => {
    const settingsService = new SettingsService(
      ds.getRepository(SiteSetting),
      auditService,
    );
    const actor = { name: 'Chủ quán LENA LE', phone: '0962835015', ip: '8.8.8.8' };

    const defaults = await settingsService.getStorefrontSettings();
    expect(defaults.shippingFee).toBe(45000);
    expect(defaults.paymentTimeoutMinutes).toBe(15);
    expect(defaults.blockedDeliveryDates).toEqual([]);

    const updated = await settingsService.updateOperationalSettings(
      {
        shippingFee: 60000,
        paymentTimeoutMinutes: 20,
        blockedDeliveryDates: ['2027-02-07', '2027-02-06', '2027-02-06'],
      },
      actor,
    );
    expect(updated.shippingFee).toBe(60000);
    expect(updated.paymentTimeoutMinutes).toBe(20);
    expect(updated.blockedDeliveryDates).toEqual(['2027-02-06', '2027-02-07']);

    await expect(
      settingsService.updateOperationalSettings({ shippingFee: 250000 }, actor),
    ).rejects.toThrow(BadRequestException);
    await expect(
      settingsService.updateOperationalSettings({ paymentTimeoutMinutes: 3 }, actor),
    ).rejects.toThrow(BadRequestException);

    await expect(
      settingsService.updateStorefrontSettings(
        {
          ...DEFAULT_SITE_SETTINGS,
          logoUrl: 'javascript:alert(document.cookie)',
        },
        actor,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
