import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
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

  @IsString({ message: 'Vui lòng nhập quy cách / định lượng.' })
  @IsNotEmpty({ message: 'Vui lòng nhập quy cách / định lượng.' })
  @MaxLength(100)
  weightOrUnit: string;

  @Type(() => Number)
  @IsNumber({}, { message: 'Giá bán phải là số hợp lệ.' })
  @Min(0, { message: 'Giá bán không được âm.' })
  @Max(100000000, { message: 'Giá bán vượt quá giới hạn cho phép.' })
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
}

export class UpdateProductDto {
  @IsOptional()
  id?: number;

  @IsOptional()
  createdAt?: unknown;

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
  @MaxLength(100)
  weightOrUnit?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: 'Giá bán phải là số hợp lệ.' })
  @Min(0, { message: 'Giá bán không được âm.' })
  @Max(100000000, { message: 'Giá bán vượt quá giới hạn cho phép.' })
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
}
