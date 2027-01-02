import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Optional,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { AdminAuthService } from '../admin-auth.service.js';
import {
  type AdminSessionPayload,
  getAdminCookieFromRequest,
} from '../token.util.js';

export const SKIP_IDLE_TOUCH_KEY = 'omnishop:skip_idle_touch';

/**
 * Gắn lên các endpoint polling ngầm (vd kiểm tra đơn mới) để không tự gia hạn
 * mốc idle timeout 30 phút của phiên admin (AUTH-08, AT-18).
 */
export const SkipIdleTouch = () => SetMetadata(SKIP_IDLE_TOUCH_KEY, true);

export interface AuthenticatedAdminRequest extends Request {
  admin?: AdminSessionPayload;
}

/**
 * Đọc IP thực từ Express `req.ip` (đã tôn trọng `app.set('trust proxy', 1)`).
 * Không đọc trực tiếp header X-Forwarded-For do client gửi để chống giả mạo IP.
 */
export function extractRequestIp(req: Request): string | null {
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
  constructor(
    private readonly adminAuthService: AdminAuthService,
    @Optional() private readonly reflector?: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedAdminRequest>();
    const token = getAdminCookieFromRequest(req);

    const skipIdleTouch =
      this.reflector?.getAllAndOverride<boolean>(SKIP_IDLE_TOUCH_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false;

    const payload = await this.adminAuthService.validateSession(
      token,
      !skipIdleTouch,
    );
    if (!payload) {
      throw new UnauthorizedException(
        'Phiên đăng nhập quản trị không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
      );
    }

    req.admin = payload;
    return true;
  }
}
