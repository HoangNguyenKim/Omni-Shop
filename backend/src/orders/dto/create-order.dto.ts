import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class CreateOrderItemDto {
  @Type(() => Number)
  @IsInt({ message: 'Mã món ăn không hợp lệ.' })
  @Min(1, { message: 'Mã món ăn không hợp lệ.' })
  productId: number;

  @Type(() => Number)
  @IsInt({ message: 'Số lượng phải là số nguyên.' })
  @Min(1, { message: 'Số lượng tối thiểu là 1.' })
  @Max(99, { message: 'Số lượng tối đa cho mỗi dòng là 99.' })
  quantity: number;

  @IsOptional()
  @IsString({ message: 'Ghi chú món không hợp lệ.' })
  @MaxLength(200, { message: 'Ghi chú cho từng món tối đa 200 ký tự.' })
  lineNote?: string;

  /**
   * Giá đơn vị client đang hiển thị (tuỳ chọn) để backend phát hiện lệch giá và trả 409 xác nhận lại (ORD-06, EDGE-18).
   */
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Đơn giá hiển thị không hợp lệ.' })
  @Min(1)
  expectedUnitPrice?: number;
}

export class CreateOrderDto {
  @IsString({ message: 'Vui lòng nhập họ tên người nhận.' })
  @IsNotEmpty({ message: 'Vui lòng nhập họ tên người nhận.' })
  @MinLength(2, { message: 'Họ tên người nhận tối thiểu 2 ký tự.' })
  @MaxLength(100, { message: 'Họ tên người nhận không vượt quá 100 ký tự.' })
  customerName: string;

  @IsString({ message: 'Vui lòng nhập số điện thoại liên hệ.' })
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại liên hệ.' })
  @MaxLength(25, { message: 'Số điện thoại không hợp lệ.' })
  customerPhone: string;

  @IsOptional()
  @IsString({ message: 'Tỉnh/Thành phố không hợp lệ.' })
  @MaxLength(60)
  province?: string;

  @IsString({ message: 'Vui lòng chọn Quận/Huyện tại Hà Nội.' })
  @IsNotEmpty({ message: 'Vui lòng chọn Quận/Huyện tại Hà Nội.' })
  @MaxLength(120)
  district: string;

  @IsString({ message: 'Vui lòng chọn Phường/Xã tại Hà Nội.' })
  @IsNotEmpty({ message: 'Vui lòng chọn Phường/Xã tại Hà Nội.' })
  @MaxLength(120)
  ward: string;

  @IsString({ message: 'Vui lòng nhập địa chỉ chi tiết (số nhà, ngõ, tên đường).' })
  @IsNotEmpty({ message: 'Vui lòng nhập địa chỉ chi tiết.' })
  @MinLength(5, { message: 'Địa chỉ chi tiết tối thiểu 5 ký tự.' })
  @MaxLength(200, { message: 'Địa chỉ chi tiết tối đa 200 ký tự.' })
  addressDetail: string;

  @IsString({ message: 'Vui lòng chọn ngày giao hàng.' })
  @Matches(/^\d{4}-\d{2}-\d{2}$/, {
    message: 'Ngày giao hàng phải có định dạng YYYY-MM-DD.',
  })
  deliveryDate: string;

  @IsOptional()
  @IsString({ message: 'Khóa chống trùng đơn không hợp lệ.' })
  @MaxLength(100)
  idempotencyKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;

  @IsArray({ message: 'Giỏ hàng không được để trống.' })
  @ArrayMinSize(1, { message: 'Vui lòng chọn ít nhất 1 món trong giỏ hàng.' })
  @ArrayMaxSize(50, { message: 'Đơn hàng tối đa 50 dòng sản phẩm.' })
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items: CreateOrderItemDto[];
}
