import {
  BadRequestException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { slugifyVietnamese } from '../common/slug.util.js';
import { Product } from '../products/entities/product.entity.js';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
} from './dto/admin-category.dto.js';
import { Category } from './entities/category.entity.js';

@Injectable()
export class CategoriesService {
  constructor(
    @InjectRepository(Category)
    private readonly categoryRepo: Repository<Category>,
    @Optional()
    private readonly dataSource?: DataSource,
  ) {}

  async findAll(): Promise<Category[]> {
    return this.categoryRepo.find({
      order: { displayOrder: 'ASC', id: 'ASC' },
    });
  }

  async createCategory(dto: CreateCategoryDto): Promise<Category> {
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

    return this.categoryRepo.save(category);
  }

  async updateCategory(id: number, dto: UpdateCategoryDto): Promise<Category> {
    const category = await this.categoryRepo.findOne({ where: { id } });
    if (!category) {
      throw new NotFoundException(`Không tìm thấy danh mục #${id}.`);
    }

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

    return this.categoryRepo.save(category);
  }

  async deleteCategory(id: number): Promise<{ deleted: true; id: number }> {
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

    await this.categoryRepo.remove(category);
    return { deleted: true, id };
  }
}
