import { Controller, Get, Param, Query } from '@nestjs/common';
import { Product } from './entities/product.entity.js';
import { ProductsService } from './products.service.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(@Query('categoryId') categoryId?: string): Promise<Product[]> {
    const parsedCategoryId =
      categoryId !== undefined && categoryId !== ''
        ? Number.parseInt(categoryId, 10)
        : undefined;
    return this.productsService.findAll(parsedCategoryId);
  }

  @Get(':slug')
  findOne(@Param('slug') slug: string): Promise<Product> {
    return this.productsService.findOneBySlug(slug);
  }
}
