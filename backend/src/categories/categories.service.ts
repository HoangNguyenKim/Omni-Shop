import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { type AuditActor, AuditService } from '../audit/audit.service.js';
import { slugifyVietnamese } from '../common/slug.util.js';
import { Product } from '../products/entities/product.entity.js';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/admin-category.dto.js';
import { Category } from './entities/category.entity.js';

const SYSTEM_ACTOR: AuditActor = { name: 'Hệ thống', phone: null };

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @Optional()
    private readonly dataSource?: DataSource,
    @Optional()
    private readonly auditService?: AuditService,
  ) {}

  async findAll(): Promise<Category[]> {
    return this.categoryRepo.find({
      order: { displayOrder: 'ASC', id: 'ASC' },
    });
  }

  async createCategory(
    dto: CreateCategoryDto,
    actor: AuditActor = SYSTEM_ACTOR,
  ): Promise<Category> {
    const baseSlug = slugifyVietnamese(dto.slug?.trim() || dto.name);
    if (!baseSlug) {
      throw new BadRequestException('Mã đường dẫn danh mục không hợp lệ.');
    }

    const existing = await this.categoryRepo.findOne({
      where: { slug: baseSlug },
    });
    if (existing) {
      throw new BadRequestException(
        `Danh mục với mã "${baseSlug}" đã tồn tại.`,
      );
    }

    let nextOrder = dto.displayOrder;
    if (nextOrder === undefined) {
      const count = await this.categoryRepo.count();
      nextOrder = count + 1;
    }

    const category = this.categoryRepo.create({
      name: dto.name.trim(),
      slug: baseSlug,
      displayOrder: nextOrder,
    });

    const saved = await this.categoryRepo.save(category);
    await this.auditService?.record({
      actor,
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: saved.id,
      newValue: {
        name: saved.name,
        slug: saved.slug,
        displayOrder: saved.displayOrder,
      },
      note: `Thêm danh mục "${saved.name}".`,
    });

    return saved;
  }

  async updateCategory(
    id: number,
    dto: UpdateCategoryDto,
    actor: AuditActor = SYSTEM_ACTOR,
  ): Promise<Category> {
    const category = await this.categoryRepo.findOne({ where: { id } });
    if (!category) {
      throw new NotFoundException(`Không tìm thấy danh mục #${id}.`);
    }

    const oldSnapshot = {
      name: category.name,
      slug: category.slug,
      displayOrder: category.displayOrder,
    };

    if (dto.name !== undefined) {
      category.name = dto.name.trim();
    }

    if (dto.slug !== undefined) {
      const nextSlug = slugifyVietnamese(dto.slug.trim() || category.name);
      if (!nextSlug) {
        throw new BadRequestException('Mã đường dẫn danh mục không hợp lệ.');
      }
      if (nextSlug !== category.slug) {
        const duplicate = await this.categoryRepo.findOne({
          where: { slug: nextSlug },
        });
        if (duplicate && duplicate.id !== category.id) {
          throw new BadRequestException(
            `Mã đường dẫn "${nextSlug}" đã tồn tại ở danh mục khác.`,
          );
        }
        category.slug = nextSlug;
      }
    }

    if (dto.displayOrder !== undefined) {
      category.displayOrder = dto.displayOrder;
    }

    const saved = await this.categoryRepo.save(category);
    await this.auditService?.record({
      actor,
      action: 'CATEGORY_UPDATED',
      entityType: 'Category',
      entityId: saved.id,
      oldValue: oldSnapshot,
      newValue: {
        name: saved.name,
        slug: saved.slug,
        displayOrder: saved.displayOrder,
      },
      note: `Cập nhật danh mục "${saved.name}".`,
    });

    return saved;
  }

  async deleteCategory(
    id: number,
    actor: AuditActor = SYSTEM_ACTOR,
  ): Promise<{ deleted: true; id: number }> {
    const category = await this.categoryRepo.findOne({ where: { id } });
    if (!category) {
      throw new NotFoundException(`Không tìm thấy danh mục #${id}.`);
    }

    if (this.dataSource) {
      const productCount = await this.dataSource
        .getRepository(Product)
        .count({ where: { categoryId: id } });
      if (productCount > 0) {
        throw new BadRequestException(
          `Danh mục này đang chứa ${productCount} món ăn. Vui lòng chuyển hoặc xóa món trước khi xóa danh mục.`,
        );
      }
    }

    const oldSnapshot = {
      name: category.name,
      slug: category.slug,
      displayOrder: category.displayOrder,
    };
    await this.categoryRepo.remove(category);

    await this.auditService?.record({
      actor,
      action: 'CATEGORY_DELETED',
      entityType: 'Category',
      entityId: id,
      oldValue: oldSnapshot,
      note: `Xoá danh mục "${category.name}".`,
    });

    return { deleted: true, id };
  }
}
