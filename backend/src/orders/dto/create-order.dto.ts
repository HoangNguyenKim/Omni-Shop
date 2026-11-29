import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import type { ContactChannel } from '../entities/order.entity.js';

export class CreateOrderItemDto {
  @IsInt({ message: 'Mã món ăn không hợp lệ.' })
  @Min(1, { message: 'Mã món ăn không hợp lệ.' })
  productId: number;

  @IsInt({ message: 'Số lượng phải là số nguyên.' })
  @Min(1, { message: 'Số lượng tối thiểu là 1.' })
  @Max(99, { message: 'Số lượng tối đa cho mỗi món là 99.' })
  quantity: number;
}

export class CreateOrderDto {
  @IsString({ message: 'Vui lòng nhập họ tên người nhận.' })
  @IsNotEmpty({ message: 'Vui lòng nhập họ tên người nhận.' })
  @MaxLength(150, { message: 'Họ tên không vượt quá 150 ký tự.' })
  customerName: string;

  @IsString({ message: 'Vui lòng nhập số điện thoại liên hệ.' })
  @Matches(/^(0|\+84)[0-9]{8,10}$/, {
    message: 'Số điện thoại không đúng định dạng Việt Nam (VD: 0912345678).',
  })
  customerPhone: string;

  @IsString({ message: 'Vui lòng nhập địa chỉ giao hàng.' })
  @IsNotEmpty({ message: 'Vui lòng nhập địa chỉ giao hàng.' })
  @MaxLength(500, { message: 'Địa chỉ giao hàng không vượt quá 500 ký tự.' })
  shippingAddress: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000, { message: 'Ghi chú không vượt quá 1000 ký tự.' })
  note?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;

  @IsIn(['ZALO', 'FACEBOOK', 'DIRECT'], {
    message: 'Kênh liên hệ phải là ZALO, FACEBOOK hoặc DIRECT.',
  })
  contactChannel: ContactChannel;

  @IsArray({ message: 'Giỏ hàng không được để trống.' })
  @ArrayMinSize(1, { message: 'Vui lòng chọn ít nhất 1 món trong giỏ hàng.' })
  @ArrayMaxSize(50, { message: 'Đơn hàng tối đa 50 dòng sản phẩm.' })
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
