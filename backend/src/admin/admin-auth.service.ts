import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import {
  AdminLoginDto,
  ChangeAdminPasswordDto,
} from './dto/admin-auth.dto.js';
import { Admin } from './entities/admin.entity.js';
import {
  getJwtSecret,
  signAdminToken,
  verifyAdminToken,
} from './token.util.js';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;
// Hash giả lập để chống dò tên đăng nhập qua chênh lệch thời gian (timing attack)
const DUMMY_BCRYPT_HASH =
  '$2b$12$KIXQ9Y1u1n4J8z0Z3v8X4eG7S1q5v4Y3W2u1t0r9e8w7q6p5o4n3m';

@Injectable()
export class AdminAuthService {
  constructor(
    @InjectRepository(Admin)
    private readonly adminRepo: Repository<Admin>,
  ) {}

  async login(dto: AdminLoginDto): Promise<{ token: string; username: string }> {
    const normalizedUsername = dto.username.trim();
    const admin = await this.adminRepo.findOne({
      where: { username: normalizedUsername },
    });

    if (!admin) {
      await bcrypt.compare(dto.password, DUMMY_BCRYPT_HASH);
      throw new UnauthorizedException(
        'Tên đăng nhập hoặc mật khẩu không chính xác.',
      );
    }

    const now = Date.now();
    if (admin.lockedUntil && admin.lockedUntil.getTime() > now) {
      const remainingMinutes = Math.max(
        1,
        Math.ceil((admin.lockedUntil.getTime() - now) / 60000),
      );
      throw new HttpException(
        `Tài khoản đang tạm khóa chống dò mật khẩu. Vui lòng thử lại sau ${remainingMinutes} phút.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const passwordMatched = await bcrypt.compare(
      dto.password,
      admin.passwordHash,
    );

    if (!passwordMatched) {
      const previousFailures =
        admin.lockedUntil && admin.lockedUntil.getTime() <= now
          ? 0
          : admin.failedAttempts;
      const nextFailures = previousFailures + 1;
      admin.failedAttempts = nextFailures;

      if (nextFailures >= MAX_FAILED_ATTEMPTS) {
        admin.lockedUntil = new Date(now + LOCKOUT_DURATION_MS);
        await this.adminRepo.save(admin);
        throw new HttpException(
          'Nhập sai mật khẩu 5 lần liên tiếp. Tài khoản đã tạm khóa 15 phút để bảo vệ an toàn.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      admin.lockedUntil = null;
      await this.adminRepo.save(admin);
      throw new UnauthorizedException(
        'Tên đăng nhập hoặc mật khẩu không chính xác.',
      );
    }

    if (admin.failedAttempts !== 0 || admin.lockedUntil !== null) {
      admin.failedAttempts = 0;
      admin.lockedUntil = null;
      await this.adminRepo.save(admin);
    }

    const token = signAdminToken(
      { sub: admin.id, username: admin.username },
      getJwtSecret(),
    );

    return { token, username: admin.username };
  }

  getSessionStatus(
    token: string | undefined,
  ): { authenticated: true; username: string } | { authenticated: false } {
    const payload = verifyAdminToken(token, getJwtSecret());
    if (!payload) {
      return { authenticated: false };
    }
    return { authenticated: true, username: payload.username };
  }

  async changePassword(
    adminId: number,
    dto: ChangeAdminPasswordDto,
  ): Promise<{ token: string; username: string }> {
    const admin = await this.adminRepo.findOne({ where: { id: adminId } });
    if (!admin) {
      throw new UnauthorizedException('Không tìm thấy tài khoản quản trị.');
    }

    const currentValid = await bcrypt.compare(
      dto.currentPassword,
      admin.passwordHash,
    );
    if (!currentValid) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác.');
    }

    if (dto.currentPassword === dto.newPassword) {
      throw new BadRequestException(
        'Mật khẩu mới cần khác với mật khẩu hiện tại.',
      );
    }

    admin.passwordHash = await bcrypt.hash(dto.newPassword, 12);
    admin.failedAttempts = 0;
    admin.lockedUntil = null;
    await this.adminRepo.save(admin);

    const token = signAdminToken(
      { sub: admin.id, username: admin.username },
      getJwtSecret(),
    );
    return { token, username: admin.username };
  }
}
