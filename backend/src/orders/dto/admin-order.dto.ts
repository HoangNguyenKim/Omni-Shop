import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class LookupOrderDto {
  @IsString({ message: 'Vui lòng nhập mã đơn hàng.' })
  @IsNotEmpty({ message: 'Vui lòng nhập mã đơn hàng.' })
  @MaxLength(50)
  orderCode: string;

  @IsString({ message: 'Vui lòng nhập số điện thoại đã đặt hàng.' })
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại đã đặt hàng.' })
  @MaxLength(25)
  phone: string;
}

export class SimpleOrderNoteDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class OutOfStockOrderDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;

  /**
   * Lối tắt tắt nhanh các món tương ứng trên thực đơn (OOS-12).
   */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  disableProductIds?: number[];
}

export class UpdateRefundInfoDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  refundBankName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  refundBankAccountNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  refundBankAccountName?: string;

  /**
   * Ghi nhận cuộc gọi khách (vd gọi 2 lần không liên hệ được — OOS-08).
   */
  @IsOptional()
  @IsString()
  @MaxLength(500)
  callNote?: string;
}

export class CompleteRefundDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  refundTransactionRef?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}

export class NoShowOrderDto {
  @IsString({ message: 'Vui lòng nhập lý do khách không nhận hàng.' })
  @IsNotEmpty({ message: 'Vui lòng nhập lý do khách không nhận hàng.' })
  @MinLength(3, { message: 'Lý do cần tối thiểu 3 ký tự.' })
  @MaxLength(500)
  reason: string;
}

export class HandleUnmatchedTransactionDto {
  @IsString({ message: 'Vui lòng nhập ghi chú cách xử lý giao dịch chưa khớp.' })
  @IsNotEmpty({ message: 'Vui lòng nhập ghi chú cách xử lý giao dịch chưa khớp.' })
  @MinLength(3, { message: 'Ghi chú xử lý cần tối thiểu 3 ký tự.' })
  @MaxLength(500)
  handledNote: string;
}
