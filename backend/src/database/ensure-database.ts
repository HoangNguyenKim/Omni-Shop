import { Logger } from '@nestjs/common';
import sql, { type ConnectionPool } from 'mssql';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import pg from 'pg';
import { SQLITE_DB_PATH } from '../common/paths.js';

const logger = new Logger('DatabaseBootstrap');

function isPostgresType(dbType: string): boolean {
  return dbType === 'postgres' || dbType === 'postgresql' || dbType === 'pg';
}

async function ensurePostgresDatabase(): Promise<boolean> {
  const host = process.env.DB_HOST ?? 'localhost';
  const port = Number.parseInt(process.env.DB_PORT ?? '5432', 10);
  const user = process.env.DB_USERNAME ?? 'omnishop';
  const password = process.env.DB_PASSWORD ?? 'omnishop_secret_2026';
  const dbName = process.env.DB_NAME ?? 'omnishop';
  const ssl =
    process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false;
  const strictMode = process.env.DB_STRICT === 'true';

  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Tên cơ sở dữ liệu "${dbName}" không hợp lệ.`);
  }

  const maxAttempts = strictMode ? 5 : 1;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const directClient = new pg.Client({
      host,
      port,
      user,
      password,
      database: dbName,
      ssl,
      connectionTimeoutMillis: 3000,
    });

    try {
      await directClient.connect();
      await directClient.end().catch(() => undefined);
      delete process.env.DB_OFFLINE_FALLBACK;
      logger.log(
        `PostgreSQL sẵn sàng — Database [${dbName}] tại ${host}:${port} đã sẵn sàng.`,
      );
      return true;
    } catch (err) {
      await directClient.end().catch(() => undefined);
      const pgErr = err as { code?: string; message?: string };

      // Mã 3D000: Database chưa tồn tại -> kết nối vào DB mặc định 'postgres' để khởi tạo
      if (pgErr?.code === '3D000') {
        const adminClient = new pg.Client({
          host,
          port,
          user,
          password,
          database: 'postgres',
          ssl,
          connectionTimeoutMillis: 3000,
        });
        try {
          await adminClient.connect();
          await adminClient.query(`CREATE DATABASE "${dbName}"`);
          delete process.env.DB_OFFLINE_FALLBACK;
          logger.log(
            `PostgreSQL sẵn sàng — Đã tự động khởi tạo Database [${dbName}].`,
          );
          return true;
        } catch (createErr) {
          const createCode = (createErr as { code?: string })?.code;
          // Mã 42P04: Database vừa được tiến trình khác tạo đồng thời
          if (createCode === '42P04') {
            delete process.env.DB_OFFLINE_FALLBACK;
            return true;
          }
          if (attempt === maxAttempts) {
            if (strictMode) throw createErr;
            process.env.DB_OFFLINE_FALLBACK = 'true';
            const msg =
              createErr instanceof Error
                ? createErr.message
                : String(createErr);
            logger.warn(
              `Không thể khởi tạo Database PostgreSQL (${msg}) -> Chuyển sang kho lưu trữ JSON cục bộ.`,
            );
            return false;
          }
        } finally {
          await adminClient.end().catch(() => undefined);
        }
      } else if (attempt < maxAttempts) {
        logger.warn(
          `Đang chờ PostgreSQL khởi động (lần thử ${attempt}/${maxAttempts})...`,
        );
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      } else {
        if (strictMode) {
          throw err;
        }
        process.env.DB_OFFLINE_FALLBACK = 'true';
        const msg = err instanceof Error ? err.message : String(err);
        logger.warn(
          `Không kết nối được PostgreSQL (${msg}) -> Chuyển sang kho lưu trữ JSON cục bộ.`,
        );
        return false;
      }
    }
  }

  return false;
}

export async function ensureDatabaseExists(): Promise<boolean> {
  if (process.env.DB_OFFLINE_FALLBACK === 'true') {
    logger.warn(
      'DB_OFFLINE_FALLBACK=true được cấu hình sẵn — sử dụng kho dữ liệu cục bộ JSON.',
    );
    return false;
  }

  const dbType = (process.env.DB_TYPE ?? 'postgres').trim().toLowerCase();

  if (isPostgresType(dbType)) {
    return ensurePostgresDatabase();
  }

  if (dbType === 'sqlite' || dbType === 'better-sqlite3') {
    const dbPath = process.env.DB_PATH?.trim() || SQLITE_DB_PATH;
    await mkdir(dirname(dbPath), { recursive: true });
    logger.log(`SQLite sẵn sàng — Tệp cơ sở dữ liệu: ${dbPath}`);
    return true;
  }

  const host = process.env.DB_HOST ?? 'localhost';
  const port = Number.parseInt(process.env.DB_PORT ?? '1433', 10);
  const user = process.env.DB_USERNAME ?? 'sa';
  const password = process.env.DB_PASSWORD ?? '';
  const dbName = process.env.DB_NAME ?? 'OmniShopSpecialty';
  const encrypt = process.env.DB_ENCRYPT === 'true';
  const trustServerCertificate = process.env.DB_TRUST_SERVER_CERT !== 'false';

  if (!/^[a-zA-Z0-9_]+$/.test(dbName)) {
    throw new Error(`Tên cơ sở dữ liệu "${dbName}" không hợp lệ.`);
  }

  let pool: ConnectionPool | null = null;
  let timeoutId: NodeJS.Timeout | undefined;
  try {
    const connectPromise = sql.connect({
      server: host,
      port,
      user,
      password,
      database: 'master',
      options: {
        encrypt,
        trustServerCertificate,
      },
      connectionTimeout: 2500,
    });
    connectPromise.catch(() => undefined);

    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        reject(new Error('SQL Server connection timed out after 3s'));
      }, 3000);
    });

    pool = await Promise.race([connectPromise, timeoutPromise]);
    if (timeoutId) clearTimeout(timeoutId);

    await pool
      .request()
      .query(
        `IF DB_ID(N'${dbName}') IS NULL BEGIN CREATE DATABASE [${dbName}]; END`,
      );
    delete process.env.DB_OFFLINE_FALLBACK;
    logger.log(
      `SQL Server sẵn sàng — Database [${dbName}] đã được kiểm tra/khởi tạo.`,
    );
    return true;
  } catch (error) {
    if (timeoutId) clearTimeout(timeoutId);
    if (process.env.DB_STRICT === 'true') {
      throw error;
    }
    process.env.DB_OFFLINE_FALLBACK = 'true';
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(
      `Không kết nối được SQL Server (${message}) -> Chuyển sang kho lưu trữ JSON cục bộ.`,
    );
    return false;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    if (pool) {
      await pool.close().catch(() => undefined);
    }
  }
}
