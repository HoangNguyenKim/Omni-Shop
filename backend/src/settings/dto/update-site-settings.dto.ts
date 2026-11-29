import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNotEmpty,
  IsNumber,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class HeroSlideDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  id: string;

  @IsString()
  @MaxLength(200)
  eyebrow: string;

  @IsString()
  @IsNotEmpty({ message: 'Tiêu đề dòng 1 của banner không được để trống.' })
  @MaxLength(200)
  titleLine1: string;

  @IsString()
  @MaxLength(200)
  titleLine2: string;

  @IsString()
  @MaxLength(1000)
  lead: string;

  @IsString()
  @IsNotEmpty({ message: 'Vui lòng chọn ảnh cho banner.' })
  @MaxLength(1000)
  image: string;

  @IsString()
  @MaxLength(300)
  imageAlt: string;
}

export class StatItemDto {
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(999999)
  target: number;

  @IsString()
  @MaxLength(40)
  suffix: string;

  @IsString()
  @MaxLength(150)
  caption: string;
}

export class UpdateSiteSettingsDto {
  @IsString()
  @IsNotEmpty({ message: 'Tên thương hiệu không được để trống.' })
  @MaxLength(120)
  brandName: string;

  @IsString()
  @MaxLength(200)
  brandSubtitle: string;

  @IsString()
  @MaxLength(1000)
  logoUrl: string;

  @IsString()
  @MaxLength(300)
  district: string;

  @IsString()
  @MaxLength(300)
  hours: string;

  @IsString()
  @MaxLength(300)
  closedDays: string;

  @IsString()
  @MaxLength(50)
  hotline: string;

  @IsString()
  @MaxLength(50)
  zaloPhone: string;

  @IsString()
  @MaxLength(200)
  fbPageId: string;

  @IsString()
  @MaxLength(150)
  sealText: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Cần có ít nhất 1 banner trên đầu trang.' })
  @ArrayMaxSize(10)
  @ValidateNested({ each: true })
  @Type(() => HeroSlideDto)
  heroSlides: HeroSlideDto[];

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(8)
  @ValidateNested({ each: true })
  @Type(() => StatItemDto)
  stats: StatItemDto[];

  @IsString()
  @MaxLength(200)
  aboutTitleLine1: string;

  @IsString()
  @MaxLength(200)
  aboutTitleLine2: string;

  @IsString()
  @MaxLength(2000)
  aboutLead1: string;

  @IsString()
  @MaxLength(2000)
  aboutLead2: string;

  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  aboutBullets: string[];

  @IsString()
  @MaxLength(1000)
  aboutImageUrl: string;
}
