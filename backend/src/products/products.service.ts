import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Category } from '../categories/entities/category.entity.js';
import { assertSafeMediaUrl, slugifyVietnamese } from '../common/slug.util.js';
import { OrderItem } from '../orders/entities/order-item.entity.js';
import {
  CreateProductDto,
  UpdateProductDto,
} from './dto/admin-product.dto.js';
import { Product } from './entities/product.entity.js';

@Injectable()
export class ProductsService {
  constructor(
    @InjectRepository(Product)
    private readonly productRepo: Repository<Product>,
    @Optional()
    private readonly dataSource?: DataSource,
  ) {}

  async findAll(categoryId?: number): Promise<Product[]> {
    const query = this.productRepo
      .createQueryBuilder('product')
      .leftJoinAndSelect('product.category', 'category')
      .orderBy('product.isAvailable', 'DESC')
      .addOrderBy('product.isFeatured', 'DESC')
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
      .addOrderBy('product.id', 'ASC')
      .getMany();
  }

  private normalizeOptionalText(val: string | null | undefined): string | null {
    if (val === undefined || val === null) return null;
    const trimmed = val.trim();
    return trimmed.length > 0 ? trimmed : null;
  }

  async createProduct(dto: CreateProductDto): Promise<Product> {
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

    const created = this.productRepo.create({
      categoryId: dto.categoryId,
      name: dto.name.trim(),
      slug: finalSlug,
      description: dto.description.trim(),
      ingredients: this.normalizeOptionalText(dto.ingredients),
      cookingGuide: this.normalizeOptionalText(dto.cookingGuide),
      dippingNote: this.normalizeOptionalText(dto.dippingNote),
      storageNote: this.normalizeOptionalText(dto.storageNote),
      badgeText: this.normalizeOptionalText(dto.badgeText),
      weightOrUnit: dto.weightOrUnit.trim(),
      price: Math.round(Number(dto.price)),
      imageUrl: dto.imageUrl.trim(),
      detailImageUrl: cleanDetailImg,
      isAvailable: dto.isAvailable ?? true,
      isFeatured: dto.isFeatured ?? false,
    });

    const saved = await this.productRepo.save(created);
    return (
      (await this.productRepo.findOne({
        where: { id: saved.id },
        relations: { category: true },
      })) ?? saved
    );
  }

  async updateProduct(id: number, dto: UpdateProductDto): Promise<Product> {
    const product = await this.productRepo.findOne({ where: { id } });
    if (!product) {
      throw new NotFoundException(`Không tìm thấy món ăn #${id}.`);
    }

    if (dto.imageUrl !== undefined) {
      assertSafeMediaUrl(dto.imageUrl, 'Ảnh món ăn');
      const trimmedImg = dto.imageUrl.trim();
      if (!trimmedImg) {
        throw new BadRequestException('Ảnh món ăn không được để trống.');
      }
      product.imageUrl = trimmedImg;
    }

    if (dto.detailImageUrl !== undefined) {
      const cleanDetailImg = this.normalizeOptionalText(dto.detailImageUrl);
      if (cleanDetailImg) {
        assertSafeMediaUrl(cleanDetailImg, 'Ảnh chi tiết món ăn');
      }
      product.detailImageUrl = cleanDetailImg;
    }

    if (dto.categoryId !== undefined && dto.categoryId !== product.categoryId) {
      if (this.dataSource) {
        const catExists = await this.dataSource
          .getRepository(Category)
          .findOne({ where: { id: dto.categoryId } });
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
        const duplicate = await this.productRepo.findOne({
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
    if (dto.weightOrUnit !== undefined) {
      product.weightOrUnit = dto.weightOrUnit.trim();
    }
    if (dto.price !== undefined) {
      product.price = Math.round(Number(dto.price));
    }
    if (dto.isAvailable !== undefined) {
      product.isAvailable = dto.isAvailable;
    }
    if (dto.isFeatured !== undefined) {
      product.isFeatured = dto.isFeatured;
    }

    const saved = await this.productRepo.save(product);
    return (
      (await this.productRepo.findOne({
        where: { id: saved.id },
        relations: { category: true },
      })) ?? saved
    );
  }

  async deleteProduct(id: number): Promise<{ deleted: true; id: number }> {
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

    await this.productRepo.remove(product);
    return { deleted: true, id };
  }
}
