import { Logger } from '@nestjs/common';
import sql, { type ConnectionPool } from 'mssql';

const logger = new Logger('DatabaseBootstrap');

export async function ensureDatabaseExists(): Promise<boolean> {
  if (process.env.DB_OFFLINE_FALLBACK === 'true') {
    logger.warn(
      'DB_OFFLINE_FALLBACK=true được cấu hình sẵn — sử dụng kho dữ liệu cục bộ backend/data/local-store.json.',
    );
    return false;
  }

  const host = process.env.DB_HOST ?? 'localhost';
  const port = Number.parseInt(process.env.DB_PORT ?? '1433', 10);
  const user = process.env.DB_USERNAME ?? 'sa';
  const password = process.env.DB_PASSWORD ?? '';
  const dbName = process.env.DB_NAME ?? 'OmniShopSpecialty';
  const encrypt = process.env.DB_ENCRYPT === 'true';
  const trustServerCertificate = process.env.DB_TRUST_SERVER_CERT !== 'false';

  // Chỉ cho phép tên DB hợp lệ để tránh SQL injection ở câu lệnh DDL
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
    process.env.DB_OFFLINE_FALLBACK = 'true';
    const message = error instanceof Error ? error.message : String(error);
    logger.warn(
      `Không kết nối được SQL Server (${message}) -> Tự động chuyển sang chế độ lưu trữ JSON cục bộ (backend/data/local-store.json) để Backend API hoạt động đầy đủ.`,
    );
    return false;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    if (pool) {
      await pool.close().catch(() => undefined);
    }
  }
}
