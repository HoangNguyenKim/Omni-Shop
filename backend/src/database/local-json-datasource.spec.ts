import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AdminAuthService } from '../admin/admin-auth.service.js';
import { Admin } from '../admin/entities/admin.entity.js';
import { CategoriesService } from '../categories/categories.service.js';
import { Category } from '../categories/entities/category.entity.js';
import { OrdersService } from '../orders/orders.service.js';
import { Product } from '../products/entities/product.entity.js';
import { ProductsService } from '../products/products.service.js';
import { runSeed } from '../seed.js';
import { SiteSetting } from '../settings/entities/site-setting.entity.js';
import { SettingsService } from '../settings/settings.service.js';
import { LocalJsonDataSource } from './local-json-datasource.js';

describe('LocalJsonDataSource offline fallback end-to-end', () => {
  let tempDir: string;
  let localDs: LocalJsonDataSource;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'omnishop-local-store-'));
    localDs = new LocalJsonDataSource(join(tempDir, 'local-store.json'));
    await localDs.initialize();
    delete process.env.ADMIN_USERNAME;
    delete process.env.ADMIN_PASSWORD;
  });

  afterEach(async () => {
    await localDs.destroy();
    await rm(tempDir, { recursive: true, force: true });
  });

  it('seeds categories, products, admin (Admin@123456), and storefront settings and supports full CRUD + Orders', async () => {
    const asTypeOrmDs = localDs as unknown as DataSource;
    await runSeed(asTypeOrmDs);

    const categoriesService = new CategoriesService(
      localDs.getRepository(Category) as never,
      asTypeOrmDs,
    );
    const productsService = new ProductsService(
      localDs.getRepository(Product) as never,
      asTypeOrmDs,
    );
    const settingsService = new SettingsService(
      localDs.getRepository(SiteSetting) as never,
    );
    const authService = new AdminAuthService(
      localDs.getRepository(Admin) as never,
    );
    const ordersService = new OrdersService(asTypeOrmDs);

    const categories = await categoriesService.findAll();
    expect(categories).toHaveLength(3);

    const products = await productsService.findAll();
    expect(products).toHaveLength(8);
    expect(products[0].category?.name).toBeTruthy();

    // Admin login with unified default password Admin@123456
    const loginRes = await authService.login({
      username: 'admin',
      password: 'Admin@123456',
    });
    expect(loginRes.username).toBe('admin');
    expect(authService.getSessionStatus(loginRes.token)).toEqual({
      authenticated: true,
      username: 'admin',
    });

    // Update storefront settings and reload from disk
    const currentSettings = await settingsService.getStorefrontSettings();
    const updatedSettings = await settingsService.updateStorefrontSettings({
      ...currentSettings,
      brandName: 'Ước Lễ Phố Cổ',
    });
    expect(updatedSettings.brandName).toBe('Ước Lễ Phố Cổ');

    // Toggle product out-of-stock & create order on available product
    const toggled = await productsService.updateProduct(products[1].id, {
      isAvailable: false,
    });
    expect(toggled.isAvailable).toBe(false);

    const order = await ordersService.createOrder({
      customerName: 'Nguyễn Minh Quân',
      customerPhone: '0912345678',
      shippingAddress: '45 Bà Triệu, Hoàn Kiếm, Hà Nội',
      contactChannel: 'ZALO',
      items: [{ productId: products[0].id, quantity: 2 }],
    });
    expect(order.orderCode).toMatch(/^DH-\d{8}-01-[A-Z0-9]{3}$/);
    expect(order.items).toHaveLength(1);

    const loadedOrder = await ordersService.findByOrderCode(order.orderCode);
    expect(loadedOrder.items).toHaveLength(1);
  });
});
