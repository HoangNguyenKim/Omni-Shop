import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { CookieOptions, Request, Response } from 'express';
import { AdminAuthService } from './admin-auth.service.js';
import {
  AdminLoginDto,
  ChangeAdminPasswordDto,
} from './dto/admin-auth.dto.js';
import {
  AdminAuthGuard,
  type AuthenticatedAdminRequest,
} from './guards/admin-auth.guard.js';
import {
  ADMIN_COOKIE_NAME,
  ADMIN_TOKEN_TTL_MS,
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
    maxAge: ADMIN_TOKEN_TTL_MS,
    path: '/',
  };
}

@Controller('admin/auth')
export class AdminAuthController {
  constructor(private readonly adminAuthService: AdminAuthService) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 900000, limit: 5 } })
  async login(
    @Body() dto: AdminLoginDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, username } = await this.adminAuthService.login(dto);
    res.cookie(ADMIN_COOKIE_NAME, token, buildAdminCookieOptions());
    return { username };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Res({ passthrough: true }) res: Response) {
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
    const cookiesRecord = req.cookies as Record<string, string | undefined> | undefined;
    const token =
      cookiesRecord?.[ADMIN_COOKIE_NAME] ??
      extractCookieValue(req.headers?.cookie, ADMIN_COOKIE_NAME);
    return this.adminAuthService.getSessionStatus(token);
  }

  @Patch('password')
  @UseGuards(AdminAuthGuard)
  async changePassword(
    @Req() req: AuthenticatedAdminRequest,
    @Body() dto: ChangeAdminPasswordDto,
    @Res({ passthrough: true }) res: Response,
  ) {
    const { token, username } = await this.adminAuthService.changePassword(
      req.admin!.sub,
      dto,
    );
    res.cookie(ADMIN_COOKIE_NAME, token, buildAdminCookieOptions());
    return { success: true, username };
  }
}
