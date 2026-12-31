import { Injectable, Logger, OnApplicationBootstrap } from '@nestjs/common';
import { existsSync } from 'node:fs';
import { DataSource } from 'typeorm';
import { Category } from './categories/entities/category.entity.js';
import { validateOperationalEnv } from './common/env-config.util.js';
import { SQLITE_DB_PATH } from './common/paths.js';
import { ALL_ENTITIES, ensureCustomDatabaseIndexes } from './database/database.module.js';
import { OrderItem } from './orders/entities/order-item.entity.js';
import { Order } from './orders/entities/order.entity.js';
import { Product } from './products/entities/product.entity.js';
import {
  DEFAULT_SITE_SETTINGS,
  STOREFRONT_SETTING_KEY,
} from './settings/default-settings.js';
import { SiteSetting } from './settings/entities/site-setting.entity.js';

const logger = new Logger('Seed');

export const INITIAL_CATEGORIES = [
  {
    name: 'Giò Chả Gia Truyền',
    slug: 'gio-cha-gia-truyen',
    displayOrder: 1,
  },
  {
    name: 'Nem Tôm & Nem Chưa Rán',
    slug: 'nem-tom-nem-chua-ran',
    displayOrder: 2,
  },
  {
    name: 'Món Chế Biến Sẵn & Nem Chua',
    slug: 'mon-che-bien-san',
    displayOrder: 3,
  },
] as const;

export const INITIAL_PRODUCTS = [
  {
    categorySlug: 'gio-cha-gia-truyen',
    name: 'Giò lụa LENA LE',
    slug: 'gio-lua-la-chuoi',
    badgeText: 'Bán chạy',
    description:
      'Giã từ thịt nạc đùi heo mổ ấm lúc 4 giờ sáng cùng nước mắm cốt cá cơm Phú Quốc 40 độ đạm. Gói hai lớp lá chuối hột tươi, luộc chín vừa tới nên khoanh giò trắng hồng nhẹ, giòn dai tự nhiên với các lỗ rỗ khí nhỏ, thơm dịu mùi lá chuối chín.',
    ingredients:
      'Thịt nạc đùi heo nóng 92%, mỡ khổ giòn 5%, nước mắm cốt cá cơm nguyên chất, tiêu trắng xay mịn. Không hàn the, không bột pha.',
    cookingGuide:
      'Ăn ngay sau khi cắt khoanh dày 1,2 cm. Nếu để ngăn mát tủ lạnh, có thể hấp cách thủy lại 5 phút trên xửng cho giò mềm thơm mùi lá chuối như mới ra lò.',
    dippingNote:
      'Chấm nước mắm cốt dầm ớt hiểm xanh hoặc rắc thêm chút tiêu sọ xay.',
    storageNote:
      'Ngăn mát (2–4°C) dùng ngon trong 5–7 ngày; ngăn đông giữ nguyên hương vị trong 30 ngày (rã đông tự nhiên ở ngăn mát trước khi hấp).',
    weightOrUnit: 'Đòn 500g',
    price: 135000,
    imageUrl: '/images/products/gio-lua-la-chuoi.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    categorySlug: 'gio-cha-gia-truyen',
    name: 'Chả bò Đà Nẵng tiêu hạt',
    slug: 'cha-bo-da-nang',
    badgeText: 'Đặc trưng',
    description:
      'Làm từ thịt bò đùi tươi lọc sạch gân, quết dẻo cùng tỏi Lý Sơn, đường phèn và hạt tiêu đen Tiên Phước đập dập. Lát cắt hồng đỏ tự nhiên, vị ngọt đậm của thịt bò hòa cùng vị cay nồng ấm của tiêu hạt rang.',
    ingredients:
      'Thịt đùi bò tươi 100%, tiêu đen nguyên hạt Tiên Phước, tỏi ta Lý Sơn, nước mắm nhĩ, lá chuối tươi gói tay.',
    cookingGuide:
      'Cắt lát chéo hoặc múi cau bày đĩa ăn nguội trực tiếp, kẹp bánh mì nóng giòn hoặc làm mồi nhắm cùng tỏi tươi.',
    dippingNote: 'Chấm muối tiêu chanh hoặc tương ớt xào miền Trung.',
    storageNote:
      'Ngăn mát tủ lạnh 7 ngày khi chưa mở hết lá; bọc kín màng thực phẩm sau khi cắt.',
    weightOrUnit: 'Đòn 500g',
    price: 175000,
    imageUrl: '/images/products/cha-bo-da-nang.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    categorySlug: 'gio-cha-gia-truyen',
    name: 'Chả quế nướng ống tre',
    slug: 'cha-que-nuong-ong-tre',
    badgeText: 'Nướng than',
    description:
      'Mọc heo tươi phối cùng bột quế vỏ Trà My nguyên chất và chút mật ong rừng, phết đều từng lớp mỏng rồi nướng chậm trên lửa than hoa. Lớp vỏ vàng nâu óng ả dậy hương quế ấm, bên trong mềm mọng không khô bã.',
    ingredients:
      'Nạc vai heo tươi, mỡ gáy giòn, bột quế Trà My tuyển chọn, mật ong hoa nhãn, nước mắm cốt.',
    cookingGuide:
      'Dùng ngay với xôi trắng, bánh cuốn nóng hoặc làm nóng nhanh bằng nồi chiên không dầu ở 160°C trong 3–4 phút cho lớp vỏ dậy mùi quế.',
    dippingNote:
      'Hợp nhất khi ăn kèm nước chấm bánh cuốn pha ấm hoặc nước mắm tỏi ớt dịu.',
    storageNote:
      'Ngăn mát 5 ngày; cấp đông hút chân không tối đa 30 ngày.',
    weightOrUnit: 'Miếng 500g',
    price: 145000,
    imageUrl: '/images/products/cha-que-nuong.jpg',
    isAvailable: true,
    isFeatured: false,
  },
  {
    categorySlug: 'nem-tom-nem-chua-ran',
    name: 'Nem tôm đất chưa rán (Cuốn sẵn)',
    slug: 'nem-tom-dat-chua-ran',
    badgeText: 'Hết sớm sáng',
    description:
      'Mỗi cuốn nem gói trọn một con tôm đất sông tươi bóc vỏ chừa đuôi, quyện cùng thịt vai băm, mộc nhĩ, miến dong và củ đậu thái hạt lựu trong lớp bánh tráng mỏng dẻo. Bếp cuốn mới trong ngày, cấp mát sạch sẽ để khách mua về chỉ việc thả chảo rán nóng giòn.',
    ingredients:
      'Tôm đất tươi nguyên con, thịt nạc vai heo, mộc nhĩ rừng, nấm hương, củ đậu, cà rốt, hành lá, bánh tráng gạo mỏng.',
    cookingGuide:
      'Không cần rã đông hoàn toàn nếu đang để đông mềm. Làm nóng dầu ở lửa vừa (160°C), thả nem vào chiên vàng đều 6–7 phút, vớt ra giấy thấm dầu hoặc chiên nồi chiên không dầu 180°C (phết lớp dầu mỏng) trong 12 phút.',
    dippingNote:
      'Pha nước mắm chua ngọt tỏi ớt kèm đu đủ xanh ngâm giấm và rau sống tươi.',
    storageNote:
      'Ngăn mát 2 ngày; ngăn đông có hộp lót màng chống dính giữ trọn độ giòn của vỏ tới 30 ngày.',
    weightOrUnit: 'Hộp 10 cuốn lớn',
    price: 125000,
    imageUrl: '/images/products/nem-tom-chua-ran.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    categorySlug: 'nem-tom-nem-chua-ran',
    name: 'Chả ram tôm đất Bình Định (Sơ chế)',
    slug: 'cha-ram-tom-dat',
    badgeText: 'Cuốn tươi',
    description:
      'Cuốn nhỏ cỡ ngón tay bằng bánh tráng phơi sương Bình Định chính gốc nên khi chiên lên giòn xốp rụm suốt nhiều giờ mà không ngấm dầu. Nhân tôm đất đỏ ngọt tự nhiên quyện chút thịt ba chỉ béo mềm và hành tím phi thơm.',
    ingredients:
      'Tôm đất đầm Thị Nại, thịt ba chỉ heo tươi, hành tím Lý Sơn thái lát, bánh tráng phơi sương Bình Định, tiêu sọ.',
    cookingGuide:
      'Lấy trực tiếp từ ngăn đông thả vào chảo dầu nguội vừa ấm, bật lửa nhỏ vừa đảo đều 5–6 phút tới khi vỏ vàng rơm thì tăng lửa 20 giây cuối để ép dầu ra ngoài.',
    dippingNote:
      'Cuốn lá cải bẹ xanh, dưa leo, xoài chua chấm tương ớt cay hoặc mắm đậu phộng.',
    storageNote:
      'Bảo quản ngăn đông (-18°C) dùng dần trong 45 ngày; không để ngăn mát lâu tránh ẩm bánh tráng.',
    weightOrUnit: 'Khay 500g (~32 cuốn)',
    price: 155000,
    imageUrl: '/images/products/cha-ram-tom-dat.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    categorySlug: 'mon-che-bien-san',
    name: 'Nem chua truyền thống gói lá ổi',
    slug: 'nem-chua-truyen-thong',
    badgeText: 'Ủ lá ổi',
    description:
      'Thịt mông heo nạc dẻo trộn bì heo thái sợi mảnh trong veo, thính gạo tám rang vàng cùng lá ổi non, lát tỏi trắng và ớt hiểm đỏ. Ủ tự nhiên đủ 36–48 giờ cho vị chua thanh dịu, cắn giòn sần sật, khô ráo sạch sẽ.',
    ingredients:
      'Thịt nạc mông heo tươi, bì heo luộc cạo sạch mỡ thái chỉ, thính gạo tám thơm, lá ổi non, tỏi ta, ớt tươi, lá chuối ngự.',
    cookingGuide:
      'Bóc lá dùng ngay khi nem đã đạt độ chua vừa ý; hoặc đem nướng nhẹ trên than hồng / áp chảo không dầu làm món nem chua nướng thơm lừng.',
    dippingNote:
      'Chấm tương ớt Bắc cay nồng (bếp tặng kèm 1 gói tương ớt nhà làm cho mỗi chục).',
    storageNote:
      'Khi nem đã đủ độ chua, cất ngay vào ngăn mát tủ lạnh để hãm chua, dùng ngon trong 7–10 ngày.',
    weightOrUnit: 'Chục 10 chiếc',
    price: 95000,
    imageUrl: '/images/products/nem-chua-truyen-thong.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    categorySlug: 'mon-che-bien-san',
    name: 'Giò thủ xào mộc nhĩ tiêu sọ',
    slug: 'gio-thu-xao',
    badgeText: 'Đãi khách',
    description:
      'Tai heo, mũi heo và lưỡi heo sơ chế kỹ với gừng rượu, thái bản vừa ăn rồi xào săn tay trên chảo gang cùng mộc nhĩ rừng và nấm hương Bắc Kạn. Ép khuôn inox truyền thống chặt tay khi còn nóng nên khoanh giò kết dính tự nhiên, giòn sần sật mà không ngấy mỡ.',
    ingredients:
      'Tai heo giòn, lưỡi heo, thịt má đào, mộc nhĩ đen, nấm hương rừng, nước mắm cốt, tiêu sọ nguyên hạt đập dập.',
    cookingGuide:
      'Thái khoanh mỏng 0,8 cm bày đĩa ăn ngay cùng cơm nóng, bánh chưng hoặc cuốn bánh tráng rau sống.',
    dippingNote:
      'Ăn kèm dưa hành muối chua ngọt và chấm nước mắm nguyên chất cắt ớt.',
    storageNote:
      'Luôn giữ ở ngăn mát tủ lạnh (2–5°C) để khoanh giò săn giòn, dùng trong 10 ngày.',
    weightOrUnit: 'Đòn 500g',
    price: 140000,
    imageUrl: '/images/products/gio-thu-xao.jpg',
    isAvailable: true,
    isFeatured: false,
  },
  {
    categorySlug: 'mon-che-bien-san',
    name: 'Chả cốm làng Vòng hấp sơ',
    slug: 'cha-com-lang-vong',
    badgeText: 'Cho bé',
    description:
      'Giò sống quết dẻo trộn đều cùng hạt cốm mộc non dẻo thơm lừng, nặn miếng tròn vừa ăn rồi hấp chín sơ trên lá sen và chiên vàng nhẹ. Khi chiên nóng lại ở nhà, lớp vỏ giòn nhẹ trong khi hạt cốm bên trong vẫn mềm dẻo ngọt bùi.',
    ingredients:
      'Thịt nạc vai heo xay dẻo, cốm non làng Vòng (22%), mỡ phần hạt lựu nhỏ, nước mắm nhĩ, lá sen khô ủ hương.',
    cookingGuide:
      'Chiên áp chảo ít dầu ở lửa vừa 2 phút mỗi mặt hoặc quay nồi chiên không dầu 175°C trong 6 phút cho vàng ruộm mặt ngoài.',
    dippingNote:
      'Ăn kèm bún đậu mắm tôm đánh sủi bọt chanh ớt, hoặc chấm tương ớt cho trẻ nhỏ.',
    storageNote:
      'Ngăn mát 5 ngày; ngăn đông hút chân không giữ trọn mùi cốm mới trong 30 ngày.',
    weightOrUnit: 'Túi hút chân không 500g',
    price: 130000,
    imageUrl: '/images/products/cha-com-lang-vong.jpg',
    isAvailable: true,
    isFeatured: false,
  },
] as const;

async function tryMigrateFromLegacySqlite(
  pgDataSource: DataSource,
): Promise<boolean> {
  if (pgDataSource.options.type !== 'postgres') {
    return false;
  }

  const legacyPath =
    process.env.LEGACY_SQLITE_PATH?.trim() ||
    process.env.DB_PATH?.trim() ||
    SQLITE_DB_PATH;

  if (!existsSync(legacyPath)) {
    return false;
  }

  let legacyDs: DataSource | null = null;
  try {
    legacyDs = new DataSource({
      type: 'better-sqlite3',
      database: legacyPath,
      readonly: true,
      entities: [Category, Product, Order, OrderItem, SiteSetting],
      synchronize: false,
    });
    await legacyDs.initialize();

    const categories = await legacyDs
      .getRepository(Category)
      .find({ order: { id: 'ASC' } });
    if (categories.length === 0) {
      return false;
    }

    const products = await legacyDs
      .getRepository(Product)
      .find({ order: { id: 'ASC' } });
    const settings = await legacyDs
      .getRepository(SiteSetting)
      .find({ order: { id: 'ASC' } });
    const orders = await legacyDs
      .getRepository(Order)
      .find({ order: { id: 'ASC' } });
    const orderItems = await legacyDs
      .getRepository(OrderItem)
      .find({ order: { id: 'ASC' } });

    await pgDataSource.transaction(async (manager) => {
      if (categories.length > 0) await manager.save(Category, categories);
      if (products.length > 0) await manager.save(Product, products);
      if (settings.length > 0) await manager.save(SiteSetting, settings);
      if (orders.length > 0) await manager.save(Order, orders);
      if (orderItems.length > 0) await manager.save(OrderItem, orderItems);

      const tables = [
        'Categories',
        'Products',
        'SiteSettings',
        'Orders',
        'OrderItems',
      ];
      for (const table of tables) {
        await manager.query(
          `SELECT setval(pg_get_serial_sequence('"${table}"', 'id'), COALESCE((SELECT MAX("id") FROM "${table}"), 1), EXISTS (SELECT 1 FROM "${table}"))`,
        );
      }
    });

    logger.log(
      `Đã tự động di chuyển dữ liệu cũ từ SQLite (${legacyPath}) sang PostgreSQL: ${categories.length} danh mục, ${products.length} món, ${orders.length} đơn hàng.`,
    );
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    logger.warn(
      `Bỏ qua bước di chuyển SQLite cũ (${msg}) — tiếp tục khởi tạo dữ liệu mặc định.`,
    );
    return false;
  } finally {
    if (legacyDs?.isInitialized) {
      await legacyDs.destroy().catch(() => undefined);
    }
  }
}

export async function runSeed(dataSource: DataSource): Promise<void> {
  const categoryRepo = dataSource.getRepository(Category);
  const productRepo = dataSource.getRepository(Product);
  const settingRepo = dataSource.getRepository(SiteSetting);

  await ensureCustomDatabaseIndexes(dataSource);

  let existingCategories = await categoryRepo.count();
  if (existingCategories === 0) {
    const migrated = await tryMigrateFromLegacySqlite(dataSource);
    if (migrated) {
      existingCategories = await categoryRepo.count();
    }
  }

  if (existingCategories === 0) {
    logger.log('Đang khởi tạo dữ liệu mẫu đặc sản truyền thống Việt Nam...');

    const savedCategories = new Map<string, Category>();
    for (const catData of INITIAL_CATEGORIES) {
      const category = categoryRepo.create({
        name: catData.name,
        slug: catData.slug,
        displayOrder: catData.displayOrder,
      });
      const saved = await categoryRepo.save(category);
      savedCategories.set(saved.slug, saved);
    }

    let sortIdx = 1;
    for (const prodData of INITIAL_PRODUCTS) {
      const category = savedCategories.get(prodData.categorySlug);
      if (!category) continue;

      const product = productRepo.create({
        categoryId: category.id,
        name: prodData.name,
        slug: prodData.slug,
        badgeText: prodData.badgeText,
        description: prodData.description,
        ingredients: prodData.ingredients,
        cookingGuide: prodData.cookingGuide,
        dippingNote: prodData.dippingNote,
        storageNote: prodData.storageNote,
        weightOrUnit: prodData.weightOrUnit,
        unitNote: prodData.weightOrUnit.slice(0, 60),
        price: prodData.price,
        imageUrl: prodData.imageUrl,
        isAvailable: prodData.isAvailable,
        isFeatured: prodData.isFeatured,
        sortOrder: sortIdx++,
      });
      await productRepo.save(product);
    }

    logger.log('Hoàn tất khởi tạo 3 danh mục và 8 món đặc sản vào Cơ sở dữ liệu!');
  } else {
    for (const prodData of INITIAL_PRODUCTS) {
      const existingProd = await productRepo.findOne({
        where: { slug: prodData.slug },
      });
      if (existingProd) {
        let changed = false;
        if (existingProd.badgeText === null) {
          existingProd.badgeText = prodData.badgeText;
          changed = true;
        }
        if (existingProd.unitNote === null && existingProd.weightOrUnit) {
          existingProd.unitNote = existingProd.weightOrUnit.slice(0, 60);
          changed = true;
        }
        if (changed) {
          await productRepo.save(existingProd);
        }
      }
    }
  }

  // AUTH-01/AUTH-11/CFG-06: Không tạo tài khoản mật khẩu mặc định; kiểm tra biến môi trường vận hành
  const envCheck = validateOperationalEnv(true);
  if (!envCheck.valid) {
    logger.error(
      `Thiếu biến môi trường vận hành bắt buộc: ${envCheck.missing.join(', ')}. Vui lòng cấu hình trong .env trước khi đăng nhập / chạy production.`,
    );
  }
  for (const warn of envCheck.warnings) {
    logger.warn(warn);
  }

  const existingStorefront = await settingRepo.findOne({
    where: { settingKey: STOREFRONT_SETTING_KEY },
  });
  if (!existingStorefront) {
    const storefrontSetting = settingRepo.create({
      settingKey: STOREFRONT_SETTING_KEY,
      valueJson: JSON.stringify(DEFAULT_SITE_SETTINGS),
    });
    await settingRepo.save(storefrontSetting);
    logger.log('Đã khởi tạo cấu hình giao diện mặc định (SiteSettings)!');
  }
}

@Injectable()
export class SeedService implements OnApplicationBootstrap {
  constructor(private readonly dataSource: DataSource) {}

  async onApplicationBootstrap(): Promise<void> {
    if (this.dataSource.isInitialized) {
      await runSeed(this.dataSource);
    }
  }
}

// Hỗ trợ chạy độc lập bằng lệnh: npm run seed
const isMainModule =
  process.argv[1] &&
  (process.argv[1].endsWith('seed.ts') || process.argv[1].endsWith('seed.js'));

if (isMainModule) {
  const { config } = await import('dotenv');
  const { LOCAL_STORE_PATH } = await import('./common/paths.js');
  const { ensureDatabaseExists } = await import('./database/ensure-database.js');
  const { LocalJsonDataSource } = await import(
    './database/local-json-datasource.js'
  );

  config();
  const dbReady = await ensureDatabaseExists();
  const dbType = (process.env.DB_TYPE ?? 'postgres').trim().toLowerCase();

  if (
    dbReady &&
    (dbType === 'postgres' || dbType === 'postgresql' || dbType === 'pg')
  ) {
    const ds = new DataSource({
      type: 'postgres',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number.parseInt(process.env.DB_PORT ?? '5432', 10),
      username: process.env.DB_USERNAME ?? 'omnishop',
      password: process.env.DB_PASSWORD ?? 'omnishop_secret_2026',
      database: process.env.DB_NAME ?? 'omnishop',
      ssl:
        process.env.DB_SSL === 'true' ? { rejectUnauthorized: false } : false,
      entities: ALL_ENTITIES,
      synchronize: true,
    });
    await ds.initialize();
    await runSeed(ds);
    await ds.destroy();
  } else if (dbReady && (dbType === 'sqlite' || dbType === 'better-sqlite3')) {
    const ds = new DataSource({
      type: 'better-sqlite3',
      database: process.env.DB_PATH?.trim() || SQLITE_DB_PATH,
      entities: ALL_ENTITIES,
      synchronize: true,
      enableWAL: true,
    });
    await ds.initialize();
    await runSeed(ds);
    await ds.destroy();
  } else if (dbReady) {
    const ds = new DataSource({
      type: 'mssql',
      host: process.env.DB_HOST ?? 'localhost',
      port: Number.parseInt(process.env.DB_PORT ?? '1433', 10),
      username: process.env.DB_USERNAME ?? 'sa',
      password: process.env.DB_PASSWORD ?? '',
      database: process.env.DB_NAME ?? 'OmniShopSpecialty',
      entities: ALL_ENTITIES,
      synchronize: true,
      options: {
        encrypt: process.env.DB_ENCRYPT === 'true',
        trustServerCertificate: process.env.DB_TRUST_SERVER_CERT !== 'false',
      },
    });

    await ds.initialize();
    await runSeed(ds);
    await ds.destroy();
  } else {
    const localDs = new LocalJsonDataSource(LOCAL_STORE_PATH);
    await localDs.initialize();
    await runSeed(localDs as unknown as DataSource);
    await localDs.destroy();
  }
}
