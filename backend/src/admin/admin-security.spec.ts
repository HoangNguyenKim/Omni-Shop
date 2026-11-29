import {
  BadRequestException,
  ExecutionContext,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcryptjs';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SITE_SETTINGS } from '../settings/default-settings.js';
import { SettingsService } from '../settings/settings.service.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminAuthGuard } from './guards/admin-auth.guard.js';
import { detectImageMagicBytes } from './magic-bytes.util.js';
import {
  ADMIN_COOKIE_NAME,
  signAdminToken,
  verifyAdminToken,
} from './token.util.js';

describe('Admin Security Layer (HMAC Token, Guard, Lockout, Magic Bytes, Settings)', () => {
  const secret = 'unit-test-secret-key-2026';

  it('signs and verifies HMAC-SHA256 admin tokens and rejects tampering or expiry', () => {
    const token = signAdminToken({ sub: 1, username: 'admin' }, secret, 3600);
    const verified = verifyAdminToken(token, secret);
    expect(verified).not.toBeNull();
    expect(verified?.sub).toBe(1);
    expect(verified?.username).toBe('admin');

    // Wrong secret rejected
    expect(verifyAdminToken(token, 'wrong-secret')).toBeNull();

    // Tampered payload rejected
    const [h, , s] = token.split('.');
    const forgedPayload = Buffer.from(
      JSON.stringify({ sub: 99, username: 'hacker', iat: 1, exp: 9999999999 }),
    ).toString('base64url');
    expect(verifyAdminToken(`${h}.${forgedPayload}.${s}`, secret)).toBeNull();

    // Expired token rejected
    const expired = signAdminToken({ sub: 1, username: 'admin' }, secret, -5);
    expect(verifyAdminToken(expired, secret)).toBeNull();
  });

  it('enforces AdminAuthGuard strictly on HttpOnly cookie', () => {
    process.env.JWT_SECRET = secret;
    const guard = new AdminAuthGuard();
    const validToken = signAdminToken({ sub: 1, username: 'admin' }, secret);

    const makeCtx = (cookies?: Record<string, string>) =>
      ({
        switchToHttp: () => ({
          getRequest: () => ({ cookies: cookies ?? {}, headers: {} }),
        }),
      }) as unknown as ExecutionContext;

    expect(() => guard.canActivate(makeCtx())).toThrow(UnauthorizedException);
    expect(() =>
      guard.canActivate(makeCtx({ [ADMIN_COOKIE_NAME]: 'forged.jwt.sig' })),
    ).toThrow(UnauthorizedException);
    expect(
      guard.canActivate(makeCtx({ [ADMIN_COOKIE_NAME]: validToken })),
    ).toBe(true);
  });

  it('locks admin account for 15 minutes after 5 consecutive failed login attempts', async () => {
    process.env.JWT_SECRET = secret;
    const passwordHash = await bcrypt.hash('Correct@123456', 4);
    const adminRecord = {
      id: 1,
      username: 'admin',
      passwordHash,
      failedAttempts: 4,
      lockedUntil: null as Date | null,
    };

    const mockRepo = {
      findOne: vi.fn().mockResolvedValue(adminRecord),
      save: vi.fn().mockImplementation(async (a) => a),
    };

    const authService = new AdminAuthService(mockRepo as never);

    // 5th wrong attempt triggers 15-minute lockout (HTTP 429)
    await expect(
      authService.login({ username: 'admin', password: 'WrongPassword' }),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    } satisfies Partial<HttpException>);

    expect(adminRecord.failedAttempts).toBe(5);
    expect(adminRecord.lockedUntil).toBeInstanceOf(Date);
    expect(adminRecord.lockedUntil!.getTime()).toBeGreaterThan(
      Date.now() + 14 * 60 * 1000,
    );

    // Even with the right password while locked, login is blocked with 429
    await expect(
      authService.login({ username: 'admin', password: 'Correct@123456' }),
    ).rejects.toMatchObject({
      status: HttpStatus.TOO_MANY_REQUESTS,
    });
  });

  it('validates image Magic Bytes strictly (JPEG, PNG, WebP only; blocks SVG/HTML/GIF)', () => {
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

  it('rejects unsafe javascript: URLs in SiteSettings updates', async () => {
    const mockSettingRepo = {
      findOne: vi.fn().mockResolvedValue(null),
      create: vi.fn((x) => x),
      save: vi.fn(async (x) => x),
    };
    const settingsService = new SettingsService(mockSettingRepo as never);

    const defaults = await settingsService.getStorefrontSettings();
    expect(defaults.brandName).toBe(DEFAULT_SITE_SETTINGS.brandName);

    await expect(
      settingsService.updateStorefrontSettings({
        ...DEFAULT_SITE_SETTINGS,
        logoUrl: 'javascript:alert(document.cookie)',
      }),
    ).rejects.toThrow(BadRequestException);
  });
});
