import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { CategoriesService } from '../categories/categories.service.js';
import {
  CreateCategoryDto,
  UpdateCategoryDto,
} from '../categories/dto/admin-category.dto.js';
import { Category } from '../categories/entities/category.entity.js';
import {
  CreateProductDto,
  UpdateProductDto,
} from '../products/dto/admin-product.dto.js';
import { Product } from '../products/entities/product.entity.js';
import { ProductsService } from '../products/products.service.js';
import {
  AdminAuthGuard,
  type AuthenticatedAdminRequest,
  extractAdminActor,
} from './guards/admin-auth.guard.js';

@Controller('admin')
@UseGuards(AdminAuthGuard)
export class AdminCatalogController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly categoriesService: CategoriesService,
  ) {}

  @Get('products')
  findAllProducts(): Promise<Product[]> {
    return this.productsService.findAllAdmin();
  }

  @Post('products')
  createProduct(
    @Body() dto: CreateProductDto,
    @Req() req: AuthenticatedAdminRequest,
  ): Promise<Product> {
    return this.productsService.createProduct(dto, extractAdminActor(req));
  }

  @Patch('products/:id')
  updateProduct(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
    @Req() req: AuthenticatedAdminRequest,
  ): Promise<Product> {
    return this.productsService.updateProduct(id, dto, extractAdminActor(req));
  }

  @Delete('products/:id')
  deleteProduct(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedAdminRequest,
  ): Promise<{ deleted: true; id: number }> {
    return this.productsService.deleteProduct(id, extractAdminActor(req));
  }

  @Post('categories')
  createCategory(
    @Body() dto: CreateCategoryDto,
    @Req() req: AuthenticatedAdminRequest,
  ): Promise<Category> {
    return this.categoriesService.createCategory(dto, extractAdminActor(req));
  }

  @Patch('categories/:id')
  updateCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
    @Req() req: AuthenticatedAdminRequest,
  ): Promise<Category> {
    return this.categoriesService.updateCategory(
      id,
      dto,
      extractAdminActor(req),
    );
  }

  @Delete('categories/:id')
  deleteCategory(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: AuthenticatedAdminRequest,
  ): Promise<{ deleted: true; id: number }> {
    return this.categoriesService.deleteCategory(id, extractAdminActor(req));
  }
}
