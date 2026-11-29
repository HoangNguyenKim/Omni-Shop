import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CategoriesModule } from '../categories/categories.module.js';
import { ProductsModule } from '../products/products.module.js';
import { AdminAuthController } from './admin-auth.controller.js';
import { AdminAuthService } from './admin-auth.service.js';
import { AdminCatalogController } from './admin-catalog.controller.js';
import { AdminUploadController } from './admin-upload.controller.js';
import { Admin } from './entities/admin.entity.js';
import { AdminAuthGuard } from './guards/admin-auth.guard.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([Admin]),
    ProductsModule,
    CategoriesModule,
  ],
  controllers: [
    AdminAuthController,
    AdminCatalogController,
    AdminUploadController,
  ],
  providers: [AdminAuthService, AdminAuthGuard],
  exports: [AdminAuthGuard, AdminAuthService],
})
export class AdminModule {}
