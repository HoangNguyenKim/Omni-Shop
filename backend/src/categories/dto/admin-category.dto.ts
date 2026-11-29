import { Type } from 'class-transformer';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateCategoryDto {
  @IsString({ message: 'Vui lòng nhập tên danh mục.' })
  @IsNotEmpty({ message: 'Vui lòng nhập tên danh mục.' })
  @MaxLength(150, { message: 'Tên danh mục tối đa 150 ký tự.' })
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  slug?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  displayOrder?: number;
}

export class UpdateCategoryDto {
  @IsOptional()
  id?: number;

  @IsOptional()
  products?: unknown;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Tên danh mục không được để trống.' })
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  slug?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  displayOrder?: number;
}
