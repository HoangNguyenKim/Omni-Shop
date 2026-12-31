import {
  Body,
  Controller,
  Get,
  Patch,
  Put,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AdminAuthGuard,
  type AuthenticatedAdminRequest,
  extractAdminActor,
} from '../admin/guards/admin-auth.guard.js';
import type { SiteSettingsPayload } from './default-settings.js';
import {
  UpdateOperationalSettingsDto,
  UpdateSiteSettingsDto,
} from './dto/update-site-settings.dto.js';
import { SettingsService } from './settings.service.js';

@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  getSettings(): Promise<SiteSettingsPayload> {
    return this.settingsService.getStorefrontSettings();
  }
}

@Controller('admin/settings')
@UseGuards(AdminAuthGuard)
export class AdminSettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Put()
  updateSettings(
    @Body() dto: UpdateSiteSettingsDto,
    @Req() req: AuthenticatedAdminRequest,
  ): Promise<SiteSettingsPayload> {
    return this.settingsService.updateStorefrontSettings(
      dto,
      extractAdminActor(req),
    );
  }

  @Patch('operations')
  updateOperationalSettings(
    @Body() dto: UpdateOperationalSettingsDto,
    @Req() req: AuthenticatedAdminRequest,
  ): Promise<SiteSettingsPayload> {
    return this.settingsService.updateOperationalSettings(
      dto,
      extractAdminActor(req),
    );
  }
}
