import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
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

export class FaqItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  id: string;

  @IsString()
  @IsNotEmpty({ message: 'Nội dung câu hỏi không được để trống.' })
  @MaxLength(400)
  question: string;

  @IsString()
  @IsNotEmpty({ message: 'Nội dung câu trả lời không được để trống.' })
  @MaxLength(2000)
  answer: string;
}

export class TetWishDto {
  @IsString()
  @MaxLength(80)
  tag: string;

  @IsString()
  @MaxLength(200)
  title: string;

  @IsString()
  @MaxLength(600)
  body: string;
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

  @IsOptional()
  @IsString()
  @MaxLength(120)
  menuTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  menuDescription?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  menuFooterNote?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  menuFooterHighlight?: string;

  @IsOptional()
  @IsBoolean()
  faqEnabled?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  faqEyebrow?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  faqTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(600)
  faqDescription?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => FaqItemDto)
  faqItems?: FaqItemDto[];

  @IsOptional()
  @IsBoolean()
  preOrderEnabled?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  preOrderBgImage?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  preOrderEyebrow?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  preOrderTitleLine1?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  preOrderTitleLine2?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  preOrderSubtitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1500)
  preOrderDescription?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  @MaxLength(300, { each: true })
  preOrderBullets?: string[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(120, { each: true })
  preOrderSteps?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(200)
  preOrderFormTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  preOrderFormSubtitle?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(15)
  @IsString({ each: true })
  @MaxLength(200, { each: true })
  preOrderTypes?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(120)
  preOrderSubmitLabel?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  orderMessageTemplate?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  preOrderMessageTemplate?: string;

  @IsOptional()
  @IsBoolean()
  visitEnabled?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  visitEyebrow?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  visitTitle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  visitDeliveryNote?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  visitMapUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  visitImageUrl?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  visitCardEyebrow?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  visitCtaLabel?: string;

  @IsOptional()
  @IsBoolean()
  tetThemeEnabled?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  tetTopBannerText?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => TetWishDto)
  tetWishes?: TetWishDto[];

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Phí giao hàng phải là số nguyên VND.' })
  @Min(0, { message: 'Phí giao hàng không được âm.' })
  @Max(200000, { message: 'Phí giao hàng tối đa 200.000đ.' })
  shippingFee?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Thời hạn thanh toán phải là số nguyên phút.' })
  @Min(5, { message: 'Thời hạn thanh toán tối thiểu 5 phút.' })
  @Max(30, { message: 'Thời hạn thanh toán tối đa 30 phút.' })
  paymentTimeoutMinutes?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(120)
  @IsString({ each: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    each: true,
    message: 'Ngày nghỉ giao hàng phải có định dạng YYYY-MM-DD.',
  })
  blockedDeliveryDates?: string[];
}

export class UpdateOperationalSettingsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Phí giao hàng phải là số nguyên VND.' })
  @Min(0, { message: 'Phí giao hàng không được âm.' })
  @Max(200000, { message: 'Phí giao hàng tối đa 200.000đ.' })
  shippingFee?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Thời hạn thanh toán phải là số nguyên phút.' })
  @Min(5, { message: 'Thời hạn thanh toán tối thiểu 5 phút.' })
  @Max(30, { message: 'Thời hạn thanh toán tối đa 30 phút.' })
  paymentTimeoutMinutes?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(120)
  @IsString({ each: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    each: true,
    message: 'Ngày nghỉ giao hàng phải có định dạng YYYY-MM-DD.',
  })
  blockedDeliveryDates?: string[];
}
