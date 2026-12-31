import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class RequestAdminOtpDto {
  @IsString({ message: 'Vui lòng nhập số điện thoại quản trị.' })
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại quản trị.' })
  @MaxLength(30, { message: 'Số điện thoại tối đa 30 ký tự.' })
  phone: string;
}

export class VerifyAdminOtpDto {
  @IsString({ message: 'Vui lòng nhập số điện thoại quản trị.' })
  @IsNotEmpty({ message: 'Vui lòng nhập số điện thoại quản trị.' })
  @MaxLength(30, { message: 'Số điện thoại tối đa 30 ký tự.' })
  phone: string;

  @IsString({ message: 'Vui lòng nhập mã OTP 6 chữ số.' })
  @Matches(/^\d{6}$/, { message: 'Mã OTP phải gồm đúng 6 chữ số.' })
  code: string;
}
