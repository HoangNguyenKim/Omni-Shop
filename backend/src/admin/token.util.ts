import { createHmac, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE_NAME = 'omnishop_admin_token';
export const ADMIN_TOKEN_TTL_SECONDS = 2 * 3600;
export const ADMIN_TOKEN_TTL_MS = ADMIN_TOKEN_TTL_SECONDS * 1000;

export interface AdminTokenPayload {
  sub: number;
  username: string;
  iat: number;
  exp: number;
}

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  return secret && secret.length > 0
    ? secret
    : 'omnishop_change_this_secret_key_2026';
}

export function signAdminToken(
  data: { sub: number; username: string },
  secret = getJwtSecret(),
  ttlSeconds = ADMIN_TOKEN_TTL_SECONDS,
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const headerB64 = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
    'utf8',
  ).toString('base64url');

  const payload: AdminTokenPayload = {
    sub: data.sub,
    username: data.username,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );

  const signingInput = `${headerB64}.${payloadB64}`;
  const signatureB64 = createHmac('sha256', secret)
    .update(signingInput)
    .digest('base64url');

  return `${signingInput}.${signatureB64}`;
}

export function verifyAdminToken(
  token: string | undefined | null,
  secret = getJwtSecret(),
): AdminTokenPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }

  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  if (!headerB64 || !payloadB64 || !signatureB64) {
    return null;
  }

  try {
    const signingInput = `${headerB64}.${payloadB64}`;
    const expectedSig = createHmac('sha256', secret)
      .update(signingInput)
      .digest();
    const providedSig = Buffer.from(signatureB64, 'base64url');

    if (
      providedSig.length !== expectedSig.length ||
      !timingSafeEqual(providedSig, expectedSig)
    ) {
      return null;
    }

    const header = JSON.parse(
      Buffer.from(headerB64, 'base64url').toString('utf8'),
    ) as { alg?: string; typ?: string };
    if (header.alg !== 'HS256') {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as Partial<AdminTokenPayload>;

    if (
      typeof payload.sub !== 'number' ||
      typeof payload.username !== 'string' ||
      !payload.username ||
      typeof payload.exp !== 'number' ||
      typeof payload.iat !== 'number'
    ) {
      return null;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.exp <= nowSec) {
      return null;
    }

    return {
      sub: payload.sub,
      username: payload.username,
      iat: payload.iat,
      exp: payload.exp,
    };
  } catch {
    return null;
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
