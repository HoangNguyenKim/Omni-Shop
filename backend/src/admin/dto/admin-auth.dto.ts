import { IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class AdminLoginDto {
  @IsString({ message: 'Vui lòng nhập tên đăng nhập.' })
  @IsNotEmpty({ message: 'Vui lòng nhập tên đăng nhập.' })
  @MaxLength(80, { message: 'Tên đăng nhập tối đa 80 ký tự.' })
  username: string;

  @IsString({ message: 'Vui lòng nhập mật khẩu.' })
  @IsNotEmpty({ message: 'Vui lòng nhập mật khẩu.' })
  @MaxLength(200, { message: 'Mật khẩu tối đa 200 ký tự.' })
  password: string;
}

export class ChangeAdminPasswordDto {
  @IsString({ message: 'Vui lòng nhập mật khẩu hiện tại.' })
  @IsNotEmpty({ message: 'Vui lòng nhập mật khẩu hiện tại.' })
  @MaxLength(200)
  currentPassword: string;

  @IsString({ message: 'Vui lòng nhập mật khẩu mới.' })
  @MinLength(8, { message: 'Mật khẩu mới phải có ít nhất 8 ký tự.' })
  @MaxLength(128, { message: 'Mật khẩu mới không vượt quá 128 ký tự.' })
  newPassword: string;

  @IsOptional()
  @IsString()
  @MaxLength(128)
  confirmPassword?: string;
}
