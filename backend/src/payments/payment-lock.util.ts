import { randomBytes } from 'node:crypto';
import type { DataSource, EntityManager } from 'typeorm';
import { getPaymentGatewayEnvConfig } from '../common/env-config.util.js';
import { Order } from '../orders/entities/order.entity.js';

const perKeyLocks = new Map<string, Promise<unknown>>();
const SQLITE_TX_LOCK_KEY = '__sqlite_tx__';

/**
 * Tuần tự hoá theo khoá trong cùng process (bảo đảm an toàn trên SQLite dev/test,
 * kết hợp cùng FOR UPDATE / advisory lock trên PostgreSQL — CONC-02, CONC-11).
 */
export function runSerializedByKey<T>(
  lockKey: string,
  task: () => Promise<T>,
): Promise<T> {
  const prev = perKeyLocks.get(lockKey) ?? Promise.resolve();
  const next = prev.then(task, task);
  const cleanup = next.then(
    () => undefined,
    () => undefined,
  );
  perKeyLocks.set(lockKey, cleanup);
  void cleanup.finally(() => {
    if (perKeyLocks.get(lockKey) === cleanup) {
      perKeyLocks.delete(lockKey);
    }
  });
  return next;
}

export function isRetryablePgConcurrencyError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { code?: string; driverError?: { code?: string } };
  const code = candidate.code ?? candidate.driverError?.code;
  // PostgreSQL serialization_failure (40001) & deadlock_detected (40P01) — CONC-15, EDGE-90
  return code === '40001' || code === '40P01';
}

export function isUniqueViolationError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as {
    code?: string;
    message?: string;
    driverError?: { code?: string; message?: string };
  };
  const code = candidate.code ?? candidate.driverError?.code ?? '';
  const msg = candidate.message ?? candidate.driverError?.message ?? '';
  return (
    code === '23505' ||
    code === 'SQLITE_CONSTRAINT_UNIQUE' ||
    msg.includes('UNIQUE constraint failed') ||
    msg.includes('duplicate key value violates unique constraint')
  );
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Thực thi transaction an toàn đa luồng:
 * - PostgreSQL: chạy song song, tự động thử lại tối đa 3 lần khi gặp 40001/40P01.
 * - SQLite (single-connection): tuần tự hoá toàn cục tránh lỗi "cannot start a transaction within a transaction".
 */
export async function runSerializedTransaction<T>(
  dataSource: DataSource,
  task: (manager: EntityManager) => Promise<T>,
  maxRetries = 3,
): Promise<T> {
  const isPostgres = dataSource.options?.type === 'postgres';
  const runWithRetry = async (): Promise<T> => {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        return await dataSource.transaction(task);
      } catch (err) {
        if (attempt < maxRetries && isRetryablePgConcurrencyError(err)) {
          await delayMs(40 * attempt);
          continue;
        }
        throw err;
      }
    }
    throw new Error('Không thể hoàn tất giao dịch sau 3 lần thử lại.');
  };

  if (isPostgres) {
    return runWithRetry();
  }
  return runSerializedByKey(SQLITE_TX_LOCK_KEY, runWithRetry);
}

/**
 * Thực thi transaction có khoá dòng đơn (SELECT ... FOR UPDATE trên PostgreSQL)
 * kèm retry tối đa 3 lần khi gặp deadlock/serialization error (CONC-02, CONC-15, EDGE-90).
 */
export async function runWithOrderLock<T>(
  dataSource: DataSource,
  orderId: number,
  task: (manager: EntityManager, lockedOrder: Order | null) => Promise<T>,
  maxRetries = 3,
): Promise<T> {
  const isPostgres = dataSource.options?.type === 'postgres';

  return runSerializedTransaction(
    dataSource,
    async (manager) => {
      let lockedOrder: Order | null = null;
      if (isPostgres) {
        lockedOrder = await manager
          .createQueryBuilder(Order, 'o')
          .setLock('pessimistic_write')
          .where('o.id = :id', { id: orderId })
          .getOne();
      } else {
        lockedOrder = await manager.findOne(Order, { where: { id: orderId } });
      }
      return task(manager, lockedOrder);
    },
    maxRetries,
  );
}

/**
 * Sinh mã thanh toán duy nhất (CSPRNG, không trùng mã đơn, không dễ đoán — ORD-22).
 * Định dạng: OMNI + 10 ký tự chữ hoa & số (tránh ký tự dễ nhầm O/0/I/1).
 */
const PAYMENT_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateUniquePaymentCode(): string {
  const bytes = randomBytes(10);
  let suffix = '';
  for (let i = 0; i < 10; i++) {
    suffix += PAYMENT_ALPHABET[bytes[i] % PAYMENT_ALPHABET.length];
  }
  return `OMNI${suffix}`;
}

/**
 * Tách chính xác mã thanh toán định dạng OMNI[A-Z0-9]{8,16} từ nội dung chuyển khoản (CONC-10).
 * Không đoán mờ theo tên khách hay số tiền.
 */
export function extractPaymentCodeToken(content: string | undefined | null): string | null {
  if (!content || typeof content !== 'string') return null;
  const upper = content.toUpperCase();
  const unique = new Set<string>();
  // Dùng ranh giới chữ-số để nhận cả định dạng phân tách bằng dấu gạch dưới (_) như FT270110_OMNI..._CK
  for (const m of upper.matchAll(/(?<![A-Z0-9])(OMNI[A-Z0-9]{8,16})(?![A-Z0-9])/g)) {
    unique.add(m[1]);
  }
  // Từ chối khi nội dung chứa >= 2 mã khác nhau để tránh khớp nhầm đơn (CONC-10)
  return unique.size === 1 ? [...unique][0] : null;
}

export interface BankTransferInfo {
  provider: string;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
}

export function getPublicBankInfo(): BankTransferInfo {
  const cfg = getPaymentGatewayEnvConfig();
  return {
    provider: cfg.provider,
    bankCode: cfg.bankCode,
    bankName: cfg.bankName || cfg.bankCode,
    accountNumber: cfg.accountNumber,
    accountName: cfg.accountName,
  };
}

/**
 * Tạo URL ảnh QR động chuẩn VietQR với đúng số tiền & đúng nội dung paymentCode (PAY-03).
 */
export function buildDynamicVietQrUrl(
  amount: number,
  paymentCode: string,
): string | null {
  const cfg = getPaymentGatewayEnvConfig();
  if (!cfg.bankCode || !cfg.accountNumber) {
    return null;
  }
  const params = new URLSearchParams({
    amount: String(Math.round(amount)),
    addInfo: paymentCode,
  });
  if (cfg.accountName) {
    params.set('accountName', cfg.accountName);
  }
  return `https://img.vietqr.io/image/${encodeURIComponent(cfg.bankCode)}-${encodeURIComponent(cfg.accountNumber)}-compact2.png?${params.toString()}`;
}
