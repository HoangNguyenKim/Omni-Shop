import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { assertSafeMediaUrl } from '../common/slug.util.js';
import {
  DEFAULT_SITE_SETTINGS,
  type SiteSettingsPayload,
  STOREFRONT_SETTING_KEY,
} from './default-settings.js';
import { UpdateSiteSettingsDto } from './dto/update-site-settings.dto.js';
import { SiteSetting } from './entities/site-setting.entity.js';

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(SiteSetting)
    private readonly settingRepo: Repository<SiteSetting>,
  ) {}

  async getStorefrontSettings(): Promise<SiteSettingsPayload> {
    const row = await this.settingRepo.findOne({
      where: { settingKey: STOREFRONT_SETTING_KEY },
    });

    if (!row?.valueJson) {
      return structuredClone(DEFAULT_SITE_SETTINGS);
    }

    try {
      const parsed = JSON.parse(row.valueJson) as Partial<SiteSettingsPayload>;
      return {
        ...structuredClone(DEFAULT_SITE_SETTINGS),
        ...parsed,
        heroSlides:
          Array.isArray(parsed.heroSlides) && parsed.heroSlides.length > 0
            ? parsed.heroSlides
            : structuredClone(DEFAULT_SITE_SETTINGS.heroSlides),
        stats:
          Array.isArray(parsed.stats) && parsed.stats.length > 0
            ? parsed.stats
            : structuredClone(DEFAULT_SITE_SETTINGS.stats),
        aboutBullets: Array.isArray(parsed.aboutBullets)
          ? parsed.aboutBullets
          : structuredClone(DEFAULT_SITE_SETTINGS.aboutBullets),
      };
    } catch {
      return structuredClone(DEFAULT_SITE_SETTINGS);
    }
  }

  async updateStorefrontSettings(
    dto: UpdateSiteSettingsDto,
  ): Promise<SiteSettingsPayload> {
    assertSafeMediaUrl(dto.logoUrl, 'Ảnh Logo');
    assertSafeMediaUrl(dto.aboutImageUrl, 'Ảnh Chuyện bếp');
    for (const slide of dto.heroSlides) {
      assertSafeMediaUrl(slide.image, 'Ảnh Banner');
    }

    const cleanPayload: SiteSettingsPayload = {
      brandName: dto.brandName.trim(),
      brandSubtitle: dto.brandSubtitle.trim(),
      logoUrl: dto.logoUrl.trim(),
      district: dto.district.trim(),
      hours: dto.hours.trim(),
      closedDays: dto.closedDays.trim(),
      hotline: dto.hotline.trim(),
      zaloPhone: dto.zaloPhone.replace(/\D/g, '') || dto.zaloPhone.trim(),
      fbPageId: dto.fbPageId.trim(),
      sealText: dto.sealText,
      heroSlides: dto.heroSlides.map((s) => ({
        id: s.id.trim(),
        eyebrow: s.eyebrow.trim(),
        titleLine1: s.titleLine1.trim(),
        titleLine2: s.titleLine2.trim(),
        lead: s.lead.trim(),
        image: s.image.trim(),
        imageAlt: s.imageAlt.trim(),
      })),
      stats: dto.stats.map((st) => ({
        target: Number(st.target),
        suffix: st.suffix,
        caption: st.caption.trim(),
      })),
      aboutTitleLine1: dto.aboutTitleLine1.trim(),
      aboutTitleLine2: dto.aboutTitleLine2.trim(),
      aboutLead1: dto.aboutLead1.trim(),
      aboutLead2: dto.aboutLead2.trim(),
      aboutBullets: dto.aboutBullets
        .map((b) => b.trim())
        .filter((b) => b.length > 0),
      aboutImageUrl: dto.aboutImageUrl.trim(),
    };

    const existing = await this.settingRepo.findOne({
      where: { settingKey: STOREFRONT_SETTING_KEY },
    });

    if (existing) {
      existing.valueJson = JSON.stringify(cleanPayload);
      await this.settingRepo.save(existing);
    } else {
      const created = this.settingRepo.create({
        settingKey: STOREFRONT_SETTING_KEY,
        valueJson: JSON.stringify(cleanPayload),
      });
      await this.settingRepo.save(created);
    }

    return cleanPayload;
  }
}
