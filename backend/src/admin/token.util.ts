import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE_NAME = 'omnishop_admin_token';
// Hết hạn sau 30 phút không thao tác, thời hạn tuyệt đối tối đa 12 giờ (AUTH-08)
export const ADMIN_SESSION_IDLE_MS = 30 * 60 * 1000;
export const ADMIN_SESSION_MAX_MS = 12 * 60 * 60 * 1000;

export interface AdminSessionPayload {
  sessionId: number;
  phone: string;
  name: string;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  return secret && secret.length > 0
    ? secret
    : 'omnishop_change_this_secret_key_2026';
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
