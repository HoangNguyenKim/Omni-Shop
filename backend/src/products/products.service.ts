import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { type AuditActor, AuditService } from '../audit/audit.service.js';
import { Category } from '../categories/entities/category.entity.js';
import { assertSafeMediaUrl, slugifyVietnamese } from '../common/slug.util.js';
import { MailService } from '../mail/mail.service.js';
import { OrderItem } from '../orders/entities/order-item.entity.js';
import {
  CreateProductDto,
  UpdateProductDto,
} from './dto/admin-product.dto.js';
import { Product } from './entities/product.entity.js';

const SYSTEM_ACTOR: AuditActor = { name: 'Hệ thống', phone: null };
const MAX_PRODUCT_PRICE = 100_000_000;

@Injectable()
export class ProductsService {
  // Tuần tự hoá sửa cùng một sản phẩm trong process (kết hợp FOR UPDATE trên PostgreSQL — CONC-14)
  private readonly productLocks = new Map<number, Promise<unknown>>();

  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @Optional()
    private readonly dataSource?: DataSource,
    @Optional()
    private readonly auditService?: AuditService,
    @Optional()
    private readonly mailService?: MailService,
  ) {}

  private runSerializedByProduct<T>(
    productId: number,
    task: () => Promise<T>,
  ): Promise<T> {
    const prev = this.productLocks.get(productId) ?? Promise.resolve();
    const next = prev.then(task, task);
    const cleanup = next.then(
      () => undefined,
      () => undefined,
    );
    this.productLocks.set(productId, cleanup);
    void cleanup.finally(() => {
      if (this.productLocks.get(productId) === cleanup) {
        this.productLocks.delete(productId);
      }
    });
    return next;
  }

  async findAll(categoryId?: number): Promise<Product[]> {
    const query = this.productRepo
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .orderBy('product.isAvailable', 'DESC')
      .addOrderBy('product.isFeatured', 'DESC')
      .addOrderBy('product.sortOrder', 'ASC')
      .addOrderBy('product.id', 'ASC');

    if (categoryId && !Number.isNaN(categoryId)) {
      query.andWhere('product.categoryId = :categoryId', { categoryId });
    }

    return query.getMany();
  }

  async findOneBySlug(slug: string): Promise<Product> {
    const product = await this.productRepo.findOne({
      where: { slug },
      relations: { category: true },
    });
    if (!product) {
      throw new NotFoundException(`Không tìm thấy món ăn với mã "${slug}".`);
    }
    return product;
  }

  async findAllAdmin(): Promise<Product[]> {
    return this.productRepo
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .orderBy('category.displayOrder', 'ASC')
      .addOrderBy('product.sortOrder', 'ASC')
      .addOrderBy('product.id', 'ASC')
      .getMany();
  }

  private normalizeOptionalText(val: string | null | undefined): string | null {
    if (val === undefined || val === null) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  private assertValidPrice(rawPrice: number): number {
    const num = Number(rawPrice);
    if (!Number.isInteger(num) || num <= 0 || num > MAX_PRODUCT_PRICE) {
      throw new BadRequestException(
        'Giá bán phải là số nguyên VND lớn hơn 0 và không vượt quá 100.000.000đ.',
      );
    }
    return num;
  }

  private pickAuditSnapshot(product: Product) {
    return {
      categoryId: product.categoryId,
      name: product.name,
      unitNote: product.unitNote,
      weightOrUnit: product.weightOrUnit,
      price: Number(product.price),
      isAvailable: product.isAvailable,
      isFeatured: product.isFeatured,
      sortOrder: product.sortOrder,
      imageUrl: product.imageUrl,
    };
  }

  async createProduct(
    dto: CreateProductDto,
    actor: AuditActor = SYSTEM_ACTOR,
  ): Promise<Product> {
    const validatedPrice = this.assertValidPrice(dto.price);
    assertSafeMediaUrl(dto.imageUrl, 'Ảnh món ăn');
    const cleanDetailImg = this.normalizeOptionalText(dto.detailImageUrl);
    if (cleanDetailImg) {
      assertSafeMediaUrl(cleanDetailImg, 'Ảnh chi tiết món ăn');
    }

    if (this.dataSource) {
      const catExists = await this.dataSource
        .getRepository(Category)
        .findOne({ where: { id: dto.categoryId } });
      if (!catExists) {
        throw new BadRequestException('Danh mục đã chọn không tồn tại.');
      }
    }

    const baseSlug = slugifyVietnamese(dto.slug?.trim() || dto.name);
    if (!baseSlug) {
      throw new BadRequestException('Mã đường dẫn (slug) món ăn không hợp lệ.');
    }

    let finalSlug = baseSlug;
    const existingSlug = await this.productRepo.findOne({
      where: { slug: finalSlug },
    });
    if (existingSlug) {
      if (dto.slug?.trim()) {
        throw new BadRequestException(
          `Mã đường dẫn "${finalSlug}" đã được sử dụng cho món khác.`,
        );
      }
      finalSlug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;
    }

    const cleanUnitNote = this.normalizeOptionalText(dto.unitNote);
    const cleanWeightOrUnit =
      dto.weightOrUnit?.trim() || cleanUnitNote || '1 phần';

    const created = this.productRepo.create({
      categoryId: dto.categoryId,
      name: dto.name.trim(),
      slug: finalSlug,
      shortDescription: this.normalizeOptionalText(dto.shortDescription),
      description: dto.description.trim(),
      ingredients: this.normalizeOptionalText(dto.ingredients),
      cookingGuide: this.normalizeOptionalText(dto.cookingGuide),
      dippingNote: this.normalizeOptionalText(dto.dippingNote),
      storageNote: this.normalizeOptionalText(dto.storageNote),
      badgeText: this.normalizeOptionalText(dto.badgeText),
      unitNote: cleanUnitNote ?? cleanWeightOrUnit.slice(0, 60),
      weightOrUnit: cleanWeightOrUnit,
      price: validatedPrice,
      imageUrl: dto.imageUrl.trim(),
      detailImageUrl: cleanDetailImg,
      isAvailable: dto.isAvailable ?? true,
      isFeatured: dto.isFeatured ?? false,
      sortOrder: dto.sortOrder ?? 0,
    });

    const saved = await this.productRepo.save(created);

    // AUD-01: Ghi audit thêm món (không gửi email — MAIL-04)
    await this.auditService?.record({
      actor,
      action: 'PRODUCT_CREATED',
      entityType: 'Product',
      entityId: saved.id,
      newValue: this.pickAuditSnapshot(saved),
      note: `Thêm món "${saved.name}".`,
    });

    return (
      (await this.productRepo.findOne({
        where: { id: saved.id },
        relations: { category: true },
      })) ?? saved
    );
  }

  /**
   * Cập nhật món ăn với khoá dòng sản phẩm (CONC-14, EDGE-87).
   * Chỉ gửi email đổi giá sau khi DB commit và khi giá mới KHÁC giá cũ (MAIL-03, MAIL-04, AT-17).
   */
  async updateProduct(
    id: number,
    dto: UpdateProductDto,
    actor: AuditActor = SYSTEM_ACTOR,
  ): Promise<Product> {
    if (dto.price !== undefined) {
      this.assertValidPrice(dto.price);
    }

    if (dto.imageUrl !== undefined) {
      assertSafeMediaUrl(dto.imageUrl, 'Ảnh món ăn');
      if (!dto.imageUrl.trim()) {
        throw new BadRequestException('Ảnh món ăn không được để trống.');
      }
    }

    if (dto.detailImageUrl !== undefined) {
      const cleanDetailImg = this.normalizeOptionalText(dto.detailImageUrl);
      if (cleanDetailImg) {
        assertSafeMediaUrl(cleanDetailImg, 'Ảnh chi tiết món ăn');
      }
    }

    const executeUpdate = async () => {
      const runInManager = async (
        productRepo: Repository<Product>,
        manager?: DataSource['manager'],
      ) => {
        let product: Product | null = null;
        if (manager && this.dataSource?.options?.type === 'postgres') {
          product = await productRepo
            .createQueryBuilder('product')
            .setLock('pessimistic_write')
            .where('product.id = :id', { id })
            .getOne();
        } else {
          product = await productRepo.findOne({ where: { id } });
        }

        if (!product) {
          throw new NotFoundException(`Không tìm thấy món ăn #${id}.`);
        }

        const oldSnapshot = this.pickAuditSnapshot(product);
        const oldPrice = Number(product.price);
        const oldAvailable = product.isAvailable;

        if (dto.imageUrl !== undefined) {
          product.imageUrl = dto.imageUrl.trim();
        }
        if (dto.detailImageUrl !== undefined) {
          product.detailImageUrl = this.normalizeOptionalText(dto.detailImageUrl);
        }

        if (
          dto.categoryId !== undefined &&
          dto.categoryId !== product.categoryId
        ) {
          const catRepo = manager
            ? manager.getRepository(Category)
            : this.dataSource?.getRepository(Category);
          if (catRepo) {
            const catExists = await catRepo.findOne({
              where: { id: dto.categoryId },
            });
            if (!catExists) {
              throw new BadRequestException('Danh mục đã chọn không tồn tại.');
            }
          }
          product.categoryId = dto.categoryId;
        }

        if (dto.name !== undefined) {
          product.name = dto.name.trim();
        }

        if (dto.slug !== undefined) {
          const nextSlug = slugifyVietnamese(dto.slug.trim() || product.name);
          if (!nextSlug) {
            throw new BadRequestException('Mã đường dẫn (slug) không hợp lệ.');
          }
          if (nextSlug !== product.slug) {
            const duplicate = await productRepo.findOne({
              where: { slug: nextSlug },
            });
            if (duplicate && duplicate.id !== product.id) {
              throw new BadRequestException(
                `Mã đường dẫn "${nextSlug}" đã tồn tại ở món khác.`,
              );
            }
            product.slug = nextSlug;
          }
        }

        if (dto.shortDescription !== undefined) {
          product.shortDescription = this.normalizeOptionalText(
            dto.shortDescription,
          );
        }
        if (dto.description !== undefined) {
          product.description = dto.description.trim();
        }
        if (dto.ingredients !== undefined) {
          product.ingredients = this.normalizeOptionalText(dto.ingredients);
        }
        if (dto.cookingGuide !== undefined) {
          product.cookingGuide = this.normalizeOptionalText(dto.cookingGuide);
        }
        if (dto.dippingNote !== undefined) {
          product.dippingNote = this.normalizeOptionalText(dto.dippingNote);
        }
        if (dto.storageNote !== undefined) {
          product.storageNote = this.normalizeOptionalText(dto.storageNote);
        }
        if (dto.badgeText !== undefined) {
          product.badgeText = this.normalizeOptionalText(dto.badgeText);
        }
        if (dto.unitNote !== undefined) {
          const cleanUnit = this.normalizeOptionalText(dto.unitNote);
          product.unitNote = cleanUnit;
          if (cleanUnit && dto.weightOrUnit === undefined) {
            product.weightOrUnit = cleanUnit;
          }
        }
        if (dto.weightOrUnit !== undefined) {
          product.weightOrUnit = dto.weightOrUnit.trim();
          if (dto.unitNote === undefined) {
            product.unitNote = product.weightOrUnit.slice(0, 60) || null;
          }
        }
        if (dto.price !== undefined) {
          product.price = this.assertValidPrice(dto.price);
        }
        if (dto.isAvailable !== undefined) {
          product.isAvailable = dto.isAvailable;
        }
        if (dto.isFeatured !== undefined) {
          product.isFeatured = dto.isFeatured;
        }
        if (dto.sortOrder !== undefined) {
          product.sortOrder = dto.sortOrder;
        }

        const saved = await productRepo.save(product);
        const newPrice = Number(saved.price);
        const priceChanged = newPrice !== oldPrice;
        const availabilityChanged = saved.isAvailable !== oldAvailable;

        const action = priceChanged
          ? 'PRODUCT_PRICE_CHANGED'
          : availabilityChanged
            ? 'PRODUCT_AVAILABILITY_CHANGED'
            : 'PRODUCT_UPDATED';

        const note = priceChanged
          ? `Đổi giá "${saved.name}": ${oldPrice.toLocaleString('vi-VN')}đ → ${newPrice.toLocaleString('vi-VN')}đ.`
          : availabilityChanged
            ? `Đổi trạng thái "${saved.name}": ${oldAvailable ? 'Còn hàng' : 'Tạm hết'} → ${saved.isAvailable ? 'Còn hàng' : 'Tạm hết'}.`
            : `Cập nhật thông tin món "${saved.name}".`;

        await this.auditService?.record(
          {
            actor,
            action,
            entityType: 'Product',
            entityId: saved.id,
            oldValue: oldSnapshot,
            newValue: this.pickAuditSnapshot(saved),
            note,
          },
          manager,
        );

        return { saved, oldPrice, newPrice, priceChanged };
      };

      if (this.dataSource && typeof this.dataSource.transaction === 'function') {
        return this.dataSource.transaction((manager) =>
          runInManager(manager.getRepository(Product), manager),
        );
      }

      return runInManager(this.productRepo);
    };

    const { saved, oldPrice, newPrice, priceChanged } =
      await this.runSerializedByProduct(id, executeUpdate);

    // Sau khi DB commit mới gửi email cảnh báo đổi giá (CONC-06, MAIL-03, MAIL-04)
    if (priceChanged && this.mailService) {
      this.mailService.schedulePriceChangeAlert({
        productName: saved.name,
        oldPrice,
        newPrice,
        adminName: actor.name,
        adminPhone: actor.phone ?? 'Không xác định',
        ip: actor.ip,
        changedAt: new Date(),
      });
    }

    return (
      (await this.productRepo.findOne({
        where: { id: saved.id },
        relations: { category: true },
      })) ?? saved
    );
  }

  async deleteProduct(
    id: number,
    actor: AuditActor = SYSTEM_ACTOR,
  ): Promise<{ deleted: true; id: number }> {
    const product = await this.productRepo.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Không tìm thấy món ăn #${id}.`);
    }

    if (this.dataSource) {
      const orderCount = await this.dataSource
        .getRepository(OrderItem)
        .count({ where: { productId: id } });
      if (orderCount > 0) {
        throw new BadRequestException(
          'Món ăn này đã phát sinh trong lịch sử đơn hàng. Vui lòng chuyển sang trạng thái "Tạm hết" thay vì xóa vĩnh viễn.',
        );
      }
    }

    const oldSnapshot = this.pickAuditSnapshot(product);
    await this.productRepo.remove(product);

    await this.auditService?.record({
      actor,
      action: 'PRODUCT_DELETED',
      entityType: 'Product',
      entityId: id,
      oldValue: oldSnapshot,
      note: `Xoá món "${product.name}".`,
    });

    return { deleted: true, id };
  }
}
