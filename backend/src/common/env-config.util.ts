import { Logger } from '@nestjs/common';

const logger = new Logger('EnvConfig');

export const DEFAULT_INSECURE_JWT_SECRET =
  'omnishop_change_this_secret_key_2026';
export const MIN_JWT_SECRET_LENGTH = 32;

export function parseAllowedCorsOrigins(raw: string | undefined): {
  origins: string[];
  hasWildcard: boolean;
} {
  const parts = (raw ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const hasWildcard = parts.some((o) => o === '*' || o.toLowerCase() === 'reflect');
  const origins = parts.filter((o) => o !== '*' && o.toLowerCase() !== 'reflect');
  return { origins, hasWildcard };
}

export interface AdminUserEntry {
  phone: string;
  name: string;
}

export interface SmtpConfig {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
}

export interface PaymentGatewayEnvConfig {
  provider: string;
  sepayApiKey: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

/**
 * Chuẩn hoá SĐT Việt Nam về dạng 10 số bắt đầu bằng 0 (ORD-02, AUTH-02).
 * Trả về null nếu không hợp lệ.
 */
export function normalizeVietnamesePhone(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  let clean = raw.trim().replace(/[\s.-]+/g, '');
  if (clean.startsWith('+84')) {
    clean = `0${clean.slice(3)}`;
  } else if (clean.startsWith('84') && clean.length === 11) {
    clean = `0${clean.slice(2)}`;
  }
  if (!/^0(3|5|7|8|9)[0-9]{8}$/.test(clean)) {
    return null;
  }
  return clean;
}

/**
 * Phân tích biến môi trường ADMIN_USERS định dạng "SĐT:Tên,SĐT:Tên" (AUTH-02, EDGE-64).
 * Bỏ qua mục sai định dạng hoặc trùng SĐT và ghi log cảnh báo.
 */
export function parseAdminUsers(
  raw: string | undefined,
  logWarnings = false,
): AdminUserEntry[] {
  if (!raw || !raw.trim()) return [];

  const result: AdminUserEntry[] = [];
  const seenPhones = new Set<string>();

  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;

    const colonIdx = trimmed.indexOf(':');
    if (colonIdx <= 0) {
      if (logWarnings) {
        logger.warn(`Bỏ qua mục ADMIN_USERS sai định dạng (thiếu dấu ":"): "${trimmed}"`);
      }
      continue;
    }

    const rawPhone = trimmed.slice(0, colonIdx).trim();
    const name = trimmed.slice(colonIdx + 1).trim();
    const normalizedPhone = normalizeVietnamesePhone(rawPhone);

    if (!normalizedPhone || name.length < 1) {
      if (logWarnings) {
        logger.warn(`Bỏ qua mục ADMIN_USERS có SĐT hoặc tên không hợp lệ: "${trimmed}"`);
      }
      continue;
    }

    if (seenPhones.has(normalizedPhone)) {
      if (logWarnings) {
        logger.warn(`Bỏ qua mục ADMIN_USERS bị trùng SĐT: ${normalizedPhone}`);
      }
      continue;
    }

    seenPhones.add(normalizedPhone);
    result.push({ phone: normalizedPhone, name });
  }

  return result;
}

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Phân tích biến môi trường TRUSTED_EMAILS cách nhau dấu phẩy (AUTH-11).
 * Chuẩn hoá chữ thường, loại trùng, bỏ qua email sai định dạng.
 */
export function parseTrustedEmails(
  raw: string | undefined,
  logWarnings = false,
): string[] {
  if (!raw || !raw.trim()) return [];

  const result: string[] = [];
  const seen = new Set<string>();

  for (const part of raw.split(',')) {
    const email = part.trim().toLowerCase();
    if (!email) continue;
    if (!SIMPLE_EMAIL_REGEX.test(email)) {
      if (logWarnings) {
        logger.warn(`Bỏ qua email không hợp lệ trong TRUSTED_EMAILS: "${part.trim()}"`);
      }
      continue;
    }
    if (seen.has(email)) continue;
    seen.add(email);
    result.push(email);
  }

  return result;
}

export function getAdminUsersFromEnv(logWarnings = false): AdminUserEntry[] {
  return parseAdminUsers(process.env.ADMIN_USERS, logWarnings);
}

export function findAdminByPhone(phone: string): AdminUserEntry | null {
  const normalized = normalizeVietnamesePhone(phone);
  if (!normalized) return null;
  const users = getAdminUsersFromEnv(false);
  return users.find((u) => u.phone === normalized) ?? null;
}

export function getTrustedEmailsFromEnv(logWarnings = false): string[] {
  return parseTrustedEmails(process.env.TRUSTED_EMAILS, logWarnings);
}

export function getSmtpConfigFromEnv(): SmtpConfig | null {
  const host = process.env.SMTP_HOST?.trim() || '';
  const port = Number.parseInt(process.env.SMTP_PORT?.trim() || '587', 10);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;
  const user = process.env.SMTP_USER?.trim() || '';
  const pass = process.env.SMTP_PASS?.trim() || '';
  const from = process.env.MAIL_FROM?.trim() || user;

  if (!host || !Number.isFinite(port) || port <= 0 || !from) {
    return null;
  }

  return { host, port, secure, user, pass, from };
}

export function isMailDevPreviewEnabled(): boolean {
  return (
    process.env.NODE_ENV !== 'production' &&
    process.env.MAIL_DEV_PREVIEW === 'true'
  );
}

export function getPaymentGatewayEnvConfig(): PaymentGatewayEnvConfig {
  return {
    provider: (process.env.PAYMENT_PROVIDER?.trim() || 'sepay').toLowerCase(),
    sepayApiKey: process.env.SEPAY_API_KEY?.trim() || '',
    bankCode: process.env.PAYMENT_BANK_CODE?.trim() || '',
    bankName: process.env.PAYMENT_BANK_NAME?.trim() || '',
    accountNumber: process.env.PAYMENT_ACCOUNT_NUMBER?.trim() || '',
    accountName: process.env.PAYMENT_ACCOUNT_NAME?.trim() || '',
  };
}

export interface EnvValidationResult {
  valid: boolean;
  missing: string[];
  warnings: string[];
}

/**
 * Kiểm tra cấu hình biến môi trường bắt buộc (AUTH-11, CFG-06, EDGE-56, EDGE-65).
 */
export function validateOperationalEnv(
  logWarnings = false,
): EnvValidationResult {
  const missing: string[] = [];
  const warnings: string[] = [];
  const isProd = process.env.NODE_ENV === 'production';

  const adminUsers = getAdminUsersFromEnv(logWarnings);
  if (adminUsers.length === 0) {
    missing.push('ADMIN_USERS');
  }

  const trustedEmails = getTrustedEmailsFromEnv(logWarnings);
  if (trustedEmails.length === 0) {
    missing.push('TRUSTED_EMAILS');
  }

  const smtp = getSmtpConfigFromEnv();
  if (!smtp && !isMailDevPreviewEnabled()) {
    missing.push('SMTP_HOST/MAIL_FROM');
  }

  if (isProd) {
    if ((process.env.DB_TYPE || 'postgres').trim().toLowerCase() !== 'postgres') {
      missing.push('DB_TYPE=postgres');
    }
    const jwtSecret = process.env.JWT_SECRET?.trim() || '';
    if (
      jwtSecret.length < MIN_JWT_SECRET_LENGTH ||
      jwtSecret === DEFAULT_INSECURE_JWT_SECRET
    ) {
      missing.push('JWT_SECRET (>=32 ký tự, khác mặc định)');
    }
    const corsParsed = parseAllowedCorsOrigins(process.env.CORS_ORIGIN);
    if (corsParsed.hasWildcard || corsParsed.origins.length === 0) {
      missing.push('CORS_ORIGIN (danh sách domain cụ thể, không dùng *)');
    }
    const pay = getPaymentGatewayEnvConfig();
    if (!pay.sepayApiKey) missing.push('SEPAY_API_KEY');
    if (!pay.bankCode || !pay.accountNumber || !pay.accountName) {
      missing.push('PAYMENT_BANK_CODE/PAYMENT_ACCOUNT_NUMBER/PAYMENT_ACCOUNT_NAME');
    }
  } else {
    const jwtSecret = process.env.JWT_SECRET?.trim() || '';
    if (
      jwtSecret.length < MIN_JWT_SECRET_LENGTH ||
      jwtSecret === DEFAULT_INSECURE_JWT_SECRET
    ) {
      warnings.push('JWT_SECRET đang dùng giá trị yếu/mặc định (chỉ chấp nhận ở dev).');
    }
    const pay = getPaymentGatewayEnvConfig();
    if (!pay.sepayApiKey) {
      warnings.push('Chưa cấu hình SEPAY_API_KEY (chế độ dev).');
    }
  }

  return {
    valid: missing.length === 0,
    missing,
    warnings,
  };
}

/**
 * Lấy chuỗi ngày YYYY-MM-DD theo múi giờ Việt Nam (Asia/Ho_Chi_Minh) (NFR-09).
 */
export function formatVietnamDate(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

export function formatVietnamDateTime(date = new Date()): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
}

export function formatVndInteger(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}
