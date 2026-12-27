import bcrypt from 'bcryptjs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Admin } from '../admin/entities/admin.entity.js';
import { Category } from '../categories/entities/category.entity.js';
import { OrderItem } from '../orders/entities/order-item.entity.js';
import { Order } from '../orders/entities/order.entity.js';
import { OrdersService } from '../orders/orders.service.js';
import { Product } from '../products/entities/product.entity.js';
import { runSeed } from '../seed.js';
import { STOREFRONT_SETTING_KEY } from '../settings/default-settings.js';
import { SiteSetting } from '../settings/entities/site-setting.entity.js';

describe('SQLite (better-sqlite3) DataSource Integration', () => {
  let tempDir: string;
  let ds: DataSource;

  beforeAll(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'omnishop-sqlite-'));
    ds = new DataSource({
      type: 'better-sqlite3',
      database: join(tempDir, 'omnishop.sqlite'),
      entities: [Category, Product, Order, OrderItem, Admin, SiteSetting],
      synchronize: true,
      enableWAL: true,
    });
    await ds.initialize();
    await runSeed(ds);
  });

  afterAll(async () => {
    if (ds?.isInitialized) {
      await ds.destroy();
    }
    await rm(tempDir, { recursive: true, force: true });
  });

  it('synchronizes all 6 entities, seeds initial data, and processes transactional orders on SQLite', async () => {
    const categories = await ds.getRepository(Category).find();
    const products = await ds.getRepository(Product).find();
    const admin = await ds.getRepository(Admin).findOne({
      where: { username: 'admin' },
    });
    const setting = await ds.getRepository(SiteSetting).findOne({
      where: { settingKey: STOREFRONT_SETTING_KEY },
    });

    expect(categories).toHaveLength(3);
    expect(products).toHaveLength(8);
    expect(admin).not.toBeNull();
    expect(await bcrypt.compare('Admin@123456', admin!.passwordHash)).toBe(true);
    expect(setting).not.toBeNull();

    const ordersService = new OrdersService(ds);
    const createdOrder = await ordersService.createOrder({
      customerName: 'Nguyễn Thị Lan',
      customerPhone: '0912345678',
      shippingAddress: '125 Phố Huế, Hà Nội',
      note: 'Giao giờ trưa',
      contactChannel: 'ZALO',
      items: [{ productId: products[0].id, quantity: 2 }],
    });

    expect(createdOrder.orderCode).toMatch(/^DH-\d{8}-01-[A-Z0-9]{3}$/);
    expect(createdOrder.totalAmount).toBe(Number(products[0].price) * 2);
    expect(createdOrder.items).toHaveLength(1);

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
