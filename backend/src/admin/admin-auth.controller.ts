import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { AdminAuthService } from './admin-auth.service.js';
import {
  RequestAdminOtpDto,
  VerifyAdminOtpDto,
} from './dto/admin-auth.dto.js';
import { extractRequestIp } from './guards/admin-auth.guard.js';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_SESSION_MAX_MS,
  extractCookieValue,
} from './token.util.js';

function isSecureCookieEnabled(): boolean {
  if (process.env.COOKIE_SECURE === 'true') return true;
  if (process.env.COOKIE_SECURE === 'false') return false;
  return process.env.NODE_ENV === 'production';
}

function buildAdminCookieOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'strict',
    secure: isSecureCookieEnabled(),
    maxAge: ADMIN_SESSION_MAX_MS,
    path: '/',
  };
}

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Post('request-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 3600000, limit: 20 } })
  async requestOtp(@Body() dto: RequestAdminOtpDto, @Req() req: Request) {
    return this.adminAuthService.requestOtp(dto, {
      ip: extractRequestIp(req),
      userAgent:
        typeof req.headers['user-agent'] === 'string'
          ? req.headers['user-agent']
          : null,
    });
  }

  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 900000, limit: 20 } })
  async verifyOtp(
    @Body() dto: VerifyAdminOtpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { rawToken, admin } = await this.adminAuthService.verifyOtp(dto, {
      ip: extractRequestIp(req),
      userAgent:
        typeof req.headers['user-agent'] === 'string'
          ? req.headers['user-agent']
          : null,
    });
    res.cookie(ADMIN_COOKIE_NAME, rawToken, buildAdminCookieOptions());
    return admin;
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const cookiesRecord = req.cookies as
      | Record<string, string | undefined>
      | undefined;
    const token =
      cookiesRecord?.[ADMIN_COOKIE_NAME] ??
      extractCookieValue(req.headers?.cookie, ADMIN_COOKIE_NAME);

    await this.adminAuthService.logout(token, {
      ip: extractRequestIp(req),
      userAgent:
        typeof req.headers['user-agent'] === 'string'
          ? req.headers['user-agent']
          : null,
    });

    res.clearCookie(ADMIN_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'strict',
      secure: isSecureCookieEnabled(),
      path: '/',
    });
    return { success: true };
  }

  @Get('me')
  @HttpCode(HttpStatus.OK)
  me(@Req() req: Request) {
    const cookiesRecord = req.cookies as
      | Record<string, string | undefined>
      | undefined;
    const token =
      cookiesRecord?.[ADMIN_COOKIE_NAME] ??
      extractCookieValue(req.headers?.cookie, ADMIN_COOKIE_NAME);
    return this.adminAuthService.getSessionStatus(token);
  }
}
