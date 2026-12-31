import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateProductDto {
  @Type(() => Number)
  @IsInt({ message: 'Danh mục món ăn không hợp lệ.' })
  @Min(1, { message: 'Danh mục món ăn không hợp lệ.' })
  categoryId: number;

  @IsString({ message: 'Vui lòng nhập tên món ăn.' })
  @IsNotEmpty({ message: 'Vui lòng nhập tên món ăn.' })
  @MaxLength(200, { message: 'Tên món ăn tối đa 200 ký tự.' })
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  shortDescription?: string | null;

  @IsString({ message: 'Vui lòng nhập mô tả món ăn.' })
  @IsNotEmpty({ message: 'Vui lòng nhập mô tả món ăn.' })
  @MaxLength(4000)
  description: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  ingredients?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  cookingGuide?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  dippingNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  storageNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  badgeText?: string | null;

  @IsOptional()
  @IsString({ message: 'Chú thích gói/khẩu phần không hợp lệ.' })
  @MaxLength(60, { message: 'Chú thích gói/khẩu phần tối đa 60 ký tự.' })
  unitNote?: string | null;

  @IsOptional()
  @IsString({ message: 'Quy cách / định lượng không hợp lệ.' })
  @MaxLength(100)
  weightOrUnit?: string;

  @Type(() => Number)
  @IsInt({ message: 'Giá bán phải là số nguyên VND hợp lệ.' })
  @Min(1, { message: 'Giá bán phải lớn hơn 0đ.' })
  @Max(100000000, { message: 'Giá bán vượt quá giới hạn cho phép (100.000.000đ).' })
  price: number;

  @IsString({ message: 'Vui lòng cung cấp ảnh món ăn.' })
  @IsNotEmpty({ message: 'Vui lòng cung cấp ảnh món ăn.' })
  @MaxLength(500)
  imageUrl: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  detailImageUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateProductDto {
  @IsOptional()
  id?: number;

  @IsOptional()
  createdAt?: unknown;

  @IsOptional()
  updatedAt?: unknown;

  @IsOptional()
  category?: unknown;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Danh mục món ăn không hợp lệ.' })
  @Min(1, { message: 'Danh mục món ăn không hợp lệ.' })
  categoryId?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Tên món ăn không được để trống.' })
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  slug?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  shortDescription?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  ingredients?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  cookingGuide?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  dippingNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  storageNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  badgeText?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60, { message: 'Chú thích gói/khẩu phần tối đa 60 ký tự.' })
  unitNote?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  weightOrUnit?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Giá bán phải là số nguyên VND hợp lệ.' })
  @Min(1, { message: 'Giá bán phải lớn hơn 0đ.' })
  @Max(100000000, { message: 'Giá bán vượt quá giới hạn cho phép (100.000.000đ).' })
  price?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  detailImageUrl?: string | null;

  @IsOptional()
  @IsBoolean()
  isAvailable?: boolean;

  @IsOptional()
  @IsBoolean()
  isFeatured?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}
