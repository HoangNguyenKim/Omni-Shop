import {
  DynamicModule,
  Global,
  Inject,
  Logger,
  Module,
  OnApplicationShutdown,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import { Admin } from '../admin/entities/admin.entity.js';
import { Category } from '../categories/entities/category.entity.js';
import { LOCAL_STORE_PATH } from '../common/paths.js';
import { OrderItem } from '../orders/entities/order-item.entity.js';
import { Order } from '../orders/entities/order.entity.js';
import { Product } from '../products/entities/product.entity.js';
import { SiteSetting } from '../settings/entities/site-setting.entity.js';
import { LocalJsonDataSource } from './local-json-datasource.js';

const logger = new Logger('DatabaseModule');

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
            if (process.env.DB_OFFLINE_FALLBACK === 'true') {
              const localDs = new LocalJsonDataSource(storePath);
              await localDs.initialize();
              logger.log(
                `Đang sử dụng kho dữ liệu cục bộ JSON: ${storePath}`,
              );
              return localDs as unknown as DataSource;
            }

            const sqlDs = new DataSource({
              type: 'mssql',
              host: config.get<string>('DB_HOST', 'localhost'),
              port: Number.parseInt(config.get<string>('DB_PORT', '1433'), 10),
              username: config.get<string>('DB_USERNAME', 'sa'),
              password: config.get<string>('DB_PASSWORD', ''),
              database: config.get<string>('DB_NAME', 'OmniShopSpecialty'),
              entities: [
                Category,
                Product,
                Order,
                OrderItem,
                Admin,
                SiteSetting,
              ],
              synchronize:
                config.get<string>('DB_SYNCHRONIZE', 'true') === 'true',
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
