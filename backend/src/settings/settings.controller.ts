import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { AdminAuthGuard } from '../admin/guards/admin-auth.guard.js';
import type { SiteSettingsPayload } from './default-settings.js';
import { UpdateSiteSettingsDto } from './dto/update-site-settings.dto.js';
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
  ): Promise<SiteSettingsPayload> {
    return this.settingsService.updateStorefrontSettings(dto);
  }
}
