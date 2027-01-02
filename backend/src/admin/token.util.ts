import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request } from 'express';
import {
  DEFAULT_INSECURE_JWT_SECRET,
  MIN_JWT_SECRET_LENGTH,
} from '../common/env-config.util.js';

export const ADMIN_COOKIE_NAME = 'omnishop_admin_token';
// Hết hạn sau 30 phút không thao tác, thời hạn tuyệt đối tối đa 12 giờ (AUTH-08)
export const ADMIN_SESSION_IDLE_MS = 30 * 60 * 1000;
export const ADMIN_SESSION_MAX_MS = 12 * 60 * 60 * 1000;
// Chỉ cập nhật lastActivityAt khi cách lần ghi trước >= 60 giây để giảm tải ghi DB
export const ADMIN_SESSION_TOUCH_INTERVAL_MS = 60 * 1000;

export interface AdminSessionPayload {
  sessionId: number;
  phone: string;
  name: string;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim() || '';
  if (process.env.NODE_ENV === 'production') {
    if (
      secret.length < MIN_JWT_SECRET_LENGTH ||
      secret === DEFAULT_INSECURE_JWT_SECRET
    ) {
      throw new Error(
        'JWT_SECRET không hợp lệ cho môi trường production (phải dài tối thiểu 32 ký tự và khác giá trị mặc định).',
      );
    }
    return secret;
  }
  return secret.length > 0 ? secret : DEFAULT_INSECURE_JWT_SECRET;
}

export function generateRawSessionToken(): string {
  return randomBytes(32).toString('hex');
}

export function hashSecretValue(
  raw: string,
  purpose: 'otp' | 'session',
  secret = getJwtSecret(),
): string {
  return createHmac('sha256', secret)
    .update(`${purpose}:${raw}`)
    .digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    const bufA = Buffer.from(a, 'hex');
    const bufB = Buffer.from(b, 'hex');
    if (bufA.length !== bufB.length) return false;
    return timingSafeEqual(bufA, bufB);
  } catch {
    return false;
  }
}

export function extractCookieValue(
  cookieHeader: string | undefined,
  cookieName: string,
): string | undefined {
  if (!cookieHeader) return undefined;
  const pairs = cookieHeader.split(';');
  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    if (key === cookieName) {
      const rawVal = pair.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(rawVal);
      } catch {
        return rawVal;
      }
    }
  }
  return undefined;
}

export function getAdminCookieFromRequest(req: Request): string | undefined {
  const cookiesRecord = req.cookies as
    | Record<string, string | undefined>
    | undefined;
  return (
    cookiesRecord?.[ADMIN_COOKIE_NAME] ??
    extractCookieValue(req.headers?.cookie, ADMIN_COOKIE_NAME)
  );
}
