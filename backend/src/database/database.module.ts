import {
  DynamicModule,
  Global,
  Inject,
  Logger,
  Module,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { DataSource, EntityManager } from 'typeorm';
import { AdminSession } from '../admin/entities/admin-session.entity.js';
import { Admin } from '../admin/entities/admin.entity.js';
import { OtpCode } from '../admin/entities/otp-code.entity.js';
import { AuditLog } from '../audit/entities/audit-log.entity.js';
import { Category } from '../categories/entities/category.entity.js';
import { LOCAL_STORE_PATH, SQLITE_DB_PATH } from '../common/paths.js';
import { OrderItem } from '../orders/entities/order-item.entity.js';
import { OrderStatusHistory } from '../orders/entities/order-status-history.entity.js';
import { Order } from '../orders/entities/order.entity.js';
import { PaymentCode } from '../payments/entities/payment-code.entity.js';
import { PaymentTransaction } from '../payments/entities/payment-transaction.entity.js';
import { Product } from '../products/entities/product.entity.js';
import { SiteSetting } from '../settings/entities/site-setting.entity.js';
import { LocalJsonDataSource } from './local-json-datasource.js';

const logger = new Logger('DatabaseModule');

export const ALL_ENTITIES = [
  Category,
  Product,
  Order,
  OrderItem,
  OrderStatusHistory,
  PaymentCode,
  PaymentTransaction,
  Admin,
  OtpCode,
  AdminSession,
  AuditLog,
  SiteSetting,
];

export async function ensureCustomDatabaseIndexes(
  dataSource: DataSource,
): Promise<void> {
  const driverType = dataSource.options?.type;
  if (driverType === 'postgres' || driverType === 'better-sqlite3') {
    try {
      await dataSource.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_PaymentCodes_orderId_active" ON "PaymentCodes" ("orderId") WHERE status = 'ACTIVE'`,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      logger.warn(`Không thể tạo partial unique index PaymentCodes: ${msg}`);
    }
  }
}

@Global()
@Module({})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(DataSource) private readonly dataSource: DataSource) {}

  static forRoot(): DynamicModule {
    return {
      module: DatabaseModule,
      global: true,
      providers: [
        {
          provide: DataSource,
          inject: [ConfigService],
          useFactory: async (config: ConfigService) => {
            const storePath =
              process.env.LOCAL_STORE_FILE?.trim() || LOCAL_STORE_PATH;
            const strictMode = config.get<string>('DB_STRICT', 'false') === 'true';

            if (!strictMode && process.env.DB_OFFLINE_FALLBACK === 'true') {
              const localDs = new LocalJsonDataSource(storePath);
              await localDs.initialize();
              logger.log(
                `Đang sử dụng kho dữ liệu cục bộ JSON: ${storePath}`,
              );
              return localDs as unknown as DataSource;
            }

            const dbType = config
              .get<string>('DB_TYPE', 'postgres')
              .trim()
              .toLowerCase();
            const synchronize =
              config.get<string>('DB_SYNCHRONIZE', 'true') === 'true';
            const entities = ALL_ENTITIES;

            if (
              dbType === 'postgres' ||
              dbType === 'postgresql' ||
              dbType === 'pg'
            ) {
              const poolSize = Math.max(
                2,
                Number.parseInt(config.get<string>('DB_POOL_SIZE', '20'), 10) ||
                  20,
              );
              const pgDs = new DataSource({
                type: 'postgres',
                host: config.get<string>('DB_HOST', 'localhost'),
                port: Number.parseInt(config.get<string>('DB_PORT', '5432'), 10),
                username: config.get<string>('DB_USERNAME', 'omnishop'),
                password: config.get<string>(
                  'DB_PASSWORD',
                  'omnishop_secret_2026',
                ),
                database: config.get<string>('DB_NAME', 'omnishop'),
                ssl:
                  config.get<string>('DB_SSL', 'false') === 'true'
                    ? { rejectUnauthorized: false }
                    : false,
                poolSize,
                extra: {
                  max: poolSize,
                  idleTimeoutMillis: 30000,
                  connectionTimeoutMillis: 5000,
                },
                entities,
                synchronize,
              });

              try {
                await pgDs.initialize();
                await ensureCustomDatabaseIndexes(pgDs);
                logger.log(
                  `Đã kết nối thành công TypeORM -> PostgreSQL (poolSize=${poolSize}).`,
                );
                return pgDs;
              } catch (error) {
                if (strictMode) {
                  throw error;
                }
                process.env.DB_OFFLINE_FALLBACK = 'true';
                const msg =
                  error instanceof Error ? error.message : String(error);
                logger.warn(
                  `TypeORM không thể kết nối PostgreSQL (${msg}) -> Chuyển sang kho lưu trữ JSON cục bộ (${storePath}).`,
                );
                const localDs = new LocalJsonDataSource(storePath);
                await localDs.initialize();
                return localDs as unknown as DataSource;
              }
            }

            if (dbType === 'sqlite' || dbType === 'better-sqlite3') {
              const sqlitePath =
                config.get<string>('DB_PATH', '').trim() || SQLITE_DB_PATH;
              await mkdir(dirname(sqlitePath), { recursive: true });
              const sqliteDs = new DataSource({
                type: 'better-sqlite3',
                database: sqlitePath,
                entities,
                synchronize,
                enableWAL: true,
              });
              await sqliteDs.initialize();
              await ensureCustomDatabaseIndexes(sqliteDs);
              logger.log(
                `Đã kết nối thành công TypeORM -> SQLite (${sqlitePath}).`,
              );
              return sqliteDs;
            }

            const sqlDs = new DataSource({
              type: 'mssql',
              host: config.get<string>('DB_HOST', 'localhost'),
              port: Number.parseInt(config.get<string>('DB_PORT', '1433'), 10),
              username: config.get<string>('DB_USERNAME', 'sa'),
              password: config.get<string>('DB_PASSWORD', ''),
              database: config.get<string>('DB_NAME', 'OmniShopSpecialty'),
              entities,
              synchronize,
              options: {
                encrypt: config.get<string>('DB_ENCRYPT', 'false') === 'true',
                trustServerCertificate:
                  config.get<string>('DB_TRUST_SERVER_CERT', 'true') !==
                  'false',
              },
            });

            try {
              await sqlDs.initialize();
              logger.log('Đã kết nối thành công TypeORM -> SQL Server.');
              return sqlDs;
            } catch (error) {
              if (strictMode) {
                throw error;
              }
              process.env.DB_OFFLINE_FALLBACK = 'true';
              const msg =
                error instanceof Error ? error.message : String(error);
              logger.warn(
                `TypeORM không thể đăng nhập SQL Server (${msg}) -> Chuyển sang kho lưu trữ JSON cục bộ (${storePath}).`,
              );
              const localDs = new LocalJsonDataSource(storePath);
              await localDs.initialize();
              return localDs as unknown as DataSource;
            }
          },
        },
        {
          provide: EntityManager,
          inject: [DataSource],
          useFactory: (ds: DataSource) => ds.manager,
        },
      ],
      exports: [DataSource, EntityManager],
    };
  }

  async onApplicationShutdown(): Promise<void> {
    if (this.dataSource?.isInitialized) {
      await this.dataSource.destroy().catch(() => undefined);
    }
  }
}
