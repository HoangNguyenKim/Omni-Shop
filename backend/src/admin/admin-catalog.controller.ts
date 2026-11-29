import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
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
import { AdminAuthGuard } from './guards/admin-auth.guard.js';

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
  createProduct(@Body() dto: CreateProductDto): Promise<Product> {
    return this.productsService.createProduct(dto);
  }

  @Patch('products/:id')
  updateProduct(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
  ): Promise<Product> {
    return this.productsService.updateProduct(id, dto);
  }

  @Delete('products/:id')
  deleteProduct(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ deleted: true; id: number }> {
    return this.productsService.deleteProduct(id);
  }

  @Post('categories')
  createCategory(@Body() dto: CreateCategoryDto): Promise<Category> {
    return this.categoriesService.createCategory(dto);
  }

  @Patch('categories/:id')
  updateCategory(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ): Promise<Category> {
    return this.categoriesService.updateCategory(id, dto);
  }

  @Delete('categories/:id')
  deleteCategory(
    @Param('id', ParseIntPipe) id: number,
  ): Promise<{ deleted: true; id: number }> {
    return this.categoriesService.deleteCategory(id);
  }
}
