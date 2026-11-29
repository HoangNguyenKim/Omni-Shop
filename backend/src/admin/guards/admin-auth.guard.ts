import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  ADMIN_COOKIE_NAME,
  type AdminTokenPayload,
  extractCookieValue,
  getJwtSecret,
  verifyAdminToken,
} from '../token.util.js';

export interface AuthenticatedAdminRequest extends Request {
  admin?: AdminTokenPayload;
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthenticatedAdminRequest>();
    const cookiesRecord = req.cookies as Record<string, string | undefined> | undefined;
    const token =
      cookiesRecord?.[ADMIN_COOKIE_NAME] ??
      extractCookieValue(req.headers?.cookie, ADMIN_COOKIE_NAME);

    const payload = verifyAdminToken(token, getJwtSecret());
    if (!payload) {
      throw new UnauthorizedException(
        'Phiên đăng nhập quản trị không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
      );
    }

    req.admin = payload;
    return true;
  }
}
