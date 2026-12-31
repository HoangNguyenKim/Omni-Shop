import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Admin } from '../admin/entities/admin.entity.js';
import { Category } from '../categories/entities/category.entity.js';
import { OrdersService } from '../orders/orders.service.js';
import { PaymentCode } from '../payments/entities/payment-code.entity.js';
import { Product } from '../products/entities/product.entity.js';
import { runSeed } from '../seed.js';
import { STOREFRONT_SETTING_KEY } from '../settings/default-settings.js';
import { SiteSetting } from '../settings/entities/site-setting.entity.js';
import { ALL_ENTITIES, ensureCustomDatabaseIndexes } from './database.module.js';

describe('SQLite (better-sqlite3) DataSource Integration', () => {
  let tempDir: string;
  let ds: DataSource;

  beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'omnishop-sqlite-'));
    ds = new DataSource({
      type: 'better-sqlite3',
      database: join(tempDir, 'omnishop.sqlite'),
      entities: ALL_ENTITIES,
      synchronize: true,
      enableWAL: true,
    });
    await ds.initialize();
    await ensureCustomDatabaseIndexes(ds);
    await runSeed(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
    await rm(tempDir, { recursive: true, force: true });
  });

  it('synchronizes all entities, seeds initial data without default password admin, enforces partial unique ACTIVE PaymentCode, and processes transactional orders', async () => {
    const categories = await ds.getRepository(Category).find();
    const products = await ds.getRepository(Product).find();
    const legacyAdminCount = await ds.getRepository(Admin).count();
    const setting = await ds.getRepository(SiteSetting).findOne({
      where: { settingKey: STOREFRONT_SETTING_KEY },
    });

    expect(categories).toHaveLength(3);
    expect(products).toHaveLength(8);
    // AUTH-01: Không tạo tài khoản mật khẩu mặc định
    expect(legacyAdminCount).toBe(0);
    expect(setting).not.toBeNull();

    const ordersService = new OrdersService(ds);
    const createdOrder = await ordersService.createOrder({
      customerName: 'Nguyễn Thị Lan',
      customerPhone: '0912345678',
      shippingAddress: '125 Phố Huế, Hà Nội',
      note: 'Giao giờ trưa',
      contactChannel: 'DIRECT',
      items: [{ productId: products[0].id, quantity: 2 }],
    });

    expect(createdOrder.orderCode).toMatch(/^DH-\d{8}-01-[A-Z0-9]{3}$/);
    expect(createdOrder.totalAmount).toBe(Number(products[0].price) * 2);
    expect(createdOrder.items).toHaveLength(1);

    // CONC-04: Partial unique index bảo đảm mỗi đơn chỉ có tối đa 1 PaymentCode ACTIVE
    const pcRepo = ds.getRepository(PaymentCode);
    await pcRepo.save(
      pcRepo.create({
        orderId: createdOrder.id,
        code: 'OMNI-TEST-001',
        attemptNo: 1,
        amount: createdOrder.totalAmount,
        expiresAt: new Date(Date.now() + 15 * 60 * 1000),
        status: 'ACTIVE',
      }),
    );
    await expect(
      pcRepo.save(
        pcRepo.create({
          orderId: createdOrder.id,
          code: 'OMNI-TEST-002',
          attemptNo: 2,
          amount: createdOrder.totalAmount,
          expiresAt: new Date(Date.now() + 15 * 60 * 1000),
          status: 'ACTIVE',
        }),
      ),
    ).rejects.toThrow();

    // Kiểm tra đặt 25 đơn đồng thời cùng mili-giây không đụng độ Transaction hay trùng mã đơn
    const concurrentOrders = await Promise.all(
      Array.from({ length: 25 }, (_, i) =>
        ordersService.createOrder({
          customerName: `Khách Cao Điểm ${i + 1}`,
          customerPhone: '0987654321',
          shippingAddress: '88 Láng Hạ, Hà Nội',
          contactChannel: 'DIRECT',
          items: [{ productId: products[0].id, quantity: 1 }],
        }),
      ),
    );
    const uniqueCodes = new Set(concurrentOrders.map((o) => o.orderCode));
    expect(uniqueCodes.size).toBe(25);
  });
});
