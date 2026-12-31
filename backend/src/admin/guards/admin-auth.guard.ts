import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AdminAuthService } from '../admin-auth.service.js';
import {
  ADMIN_COOKIE_NAME,
  type AdminSessionPayload,
  extractCookieValue,
} from '../token.util.js';

export interface AuthenticatedAdminRequest extends Request {
  admin?: AdminSessionPayload;
}

export function extractRequestIp(req: Request): string | null {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0]?.trim() || null;
  }
  return req.ip || req.socket?.remoteAddress || null;
}

export function extractAdminActor(req: AuthenticatedAdminRequest) {
  return {
    name: req.admin?.name ?? 'Admin',
    phone: req.admin?.phone ?? null,
    ip: extractRequestIp(req),
    userAgent:
      typeof req.headers['user-agent'] === 'string'
        ? req.headers['user-agent']
        : null,
  };
}

@Injectable()
export class AdminAuthGuard implements CanActivate {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedAdminRequest>();
    const cookiesRecord = req.cookies as
      | Record<string, string | undefined>
      | undefined;
    const token =
      cookiesRecord?.[ADMIN_COOKIE_NAME] ??
      extractCookieValue(req.headers?.cookie, ADMIN_COOKIE_NAME);

    const payload = await this.adminAuthService.validateSession(token, true);
    if (!payload) {
      throw new UnauthorizedException(
        'Phiên đăng nhập quản trị không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
      );
    }

    req.admin = payload;
    return true;
  }
}
