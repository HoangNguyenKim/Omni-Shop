import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { type AuditActor, AuditService } from '../audit/audit.service.js';
import { assertSafeMediaUrl } from '../common/slug.util.js';
import {
  DEFAULT_SITE_SETTINGS,
  type SiteSettingsPayload,
  STOREFRONT_SETTING_KEY,
} from './default-settings.js';
import {
  UpdateOperationalSettingsDto,
  UpdateSiteSettingsDto,
} from './dto/update-site-settings.dto.js';
import { SiteSetting } from './entities/site-setting.entity.js';

const SYSTEM_ACTOR: AuditActor = { name: 'Hệ thống', phone: null };
const DATE_YYYY_MM_DD_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function sanitizeBlockedDates(dates: unknown): string[] {
  if (!Array.isArray(dates)) return [];
  const unique = new Set<string>();
  for (const item of dates) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!DATE_YYYY_MM_DD_REGEX.test(trimmed)) continue;
    const parsed = new Date(`${trimmed}T00:00:00Z`);
    if (Number.isNaN(parsed.getTime())) continue;
    unique.add(trimmed);
  }
  return Array.from(unique).sort();
}

@Injectable()
export class SettingsService {
  constructor(
    @InjectRepository(SiteSetting)
    private readonly settingRepo: Repository<SiteSetting>,
    @Optional()
    private readonly auditService?: AuditService,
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
        faqItems: Array.isArray(parsed.faqItems)
          ? parsed.faqItems
          : structuredClone(DEFAULT_SITE_SETTINGS.faqItems),
        preOrderBullets: Array.isArray(parsed.preOrderBullets)
          ? parsed.preOrderBullets
          : structuredClone(DEFAULT_SITE_SETTINGS.preOrderBullets),
        preOrderSteps: Array.isArray(parsed.preOrderSteps)
          ? parsed.preOrderSteps
          : structuredClone(DEFAULT_SITE_SETTINGS.preOrderSteps),
        preOrderTypes: Array.isArray(parsed.preOrderTypes)
          ? parsed.preOrderTypes
          : structuredClone(DEFAULT_SITE_SETTINGS.preOrderTypes),
        tetWishes:
          Array.isArray(parsed.tetWishes) && parsed.tetWishes.length > 0
            ? parsed.tetWishes
            : structuredClone(DEFAULT_SITE_SETTINGS.tetWishes),
        shippingFee:
          typeof parsed.shippingFee === 'number' &&
          Number.isInteger(parsed.shippingFee) &&
          parsed.shippingFee >= 0 &&
          parsed.shippingFee <= 200000
            ? parsed.shippingFee
            : DEFAULT_SITE_SETTINGS.shippingFee,
        paymentTimeoutMinutes:
          typeof parsed.paymentTimeoutMinutes === 'number' &&
          Number.isInteger(parsed.paymentTimeoutMinutes) &&
          parsed.paymentTimeoutMinutes >= 5 &&
          parsed.paymentTimeoutMinutes <= 30
            ? parsed.paymentTimeoutMinutes
            : DEFAULT_SITE_SETTINGS.paymentTimeoutMinutes,
        blockedDeliveryDates: sanitizeBlockedDates(parsed.blockedDeliveryDates),
      };
    } catch {
      return structuredClone(DEFAULT_SITE_SETTINGS);
    }
  }

  async updateStorefrontSettings(
    dto: UpdateSiteSettingsDto,
    actor: AuditActor = SYSTEM_ACTOR,
  ): Promise<SiteSettingsPayload> {
    assertSafeMediaUrl(dto.logoUrl, 'Ảnh Logo');
    assertSafeMediaUrl(dto.aboutImageUrl, 'Ảnh Chuyện bếp');
    if (typeof dto.preOrderBgImage === 'string' && dto.preOrderBgImage.trim()) {
      assertSafeMediaUrl(dto.preOrderBgImage, 'Ảnh nền Đặt cỗ');
    }
    if (typeof dto.visitImageUrl === 'string' && dto.visitImageUrl.trim()) {
      assertSafeMediaUrl(dto.visitImageUrl, 'Ảnh mục Đường đến');
    }
    for (const slide of dto.heroSlides) {
      assertSafeMediaUrl(slide.image, 'Ảnh Banner');
    }

    const current = await this.getStorefrontSettings();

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
      menuTitle:
        typeof dto.menuTitle === 'string'
          ? dto.menuTitle.trim()
          : current.menuTitle,
      menuDescription:
        typeof dto.menuDescription === 'string'
          ? dto.menuDescription.trim()
          : current.menuDescription,
      menuFooterNote:
        typeof dto.menuFooterNote === 'string'
          ? dto.menuFooterNote.trim()
          : current.menuFooterNote,
      menuFooterHighlight:
        typeof dto.menuFooterHighlight === 'string'
          ? dto.menuFooterHighlight.trim()
          : current.menuFooterHighlight,
      faqEnabled:
        typeof dto.faqEnabled === 'boolean'
          ? dto.faqEnabled
          : current.faqEnabled,
      faqEyebrow:
        typeof dto.faqEyebrow === 'string'
          ? dto.faqEyebrow.trim()
          : current.faqEyebrow,
      faqTitle:
        typeof dto.faqTitle === 'string'
          ? dto.faqTitle.trim()
          : current.faqTitle,
      faqDescription:
        typeof dto.faqDescription === 'string'
          ? dto.faqDescription.trim()
          : current.faqDescription,
      faqItems: Array.isArray(dto.faqItems)
        ? dto.faqItems
            .map((item, idx) => ({
              id: item.id.trim() || `faq-${idx + 1}`,
              question: item.question.trim(),
              answer: item.answer.trim(),
            }))
            .filter((item) => item.question.length > 0 && item.answer.length > 0)
        : current.faqItems,
      preOrderEnabled:
        typeof dto.preOrderEnabled === 'boolean'
          ? dto.preOrderEnabled
          : current.preOrderEnabled,
      preOrderBgImage:
        typeof dto.preOrderBgImage === 'string'
          ? dto.preOrderBgImage.trim()
          : current.preOrderBgImage,
      preOrderEyebrow:
        typeof dto.preOrderEyebrow === 'string'
          ? dto.preOrderEyebrow.trim()
          : current.preOrderEyebrow,
      preOrderTitleLine1:
        typeof dto.preOrderTitleLine1 === 'string'
          ? dto.preOrderTitleLine1.trim()
          : current.preOrderTitleLine1,
      preOrderTitleLine2:
        typeof dto.preOrderTitleLine2 === 'string'
          ? dto.preOrderTitleLine2.trim()
          : current.preOrderTitleLine2,
      preOrderSubtitle:
        typeof dto.preOrderSubtitle === 'string'
          ? dto.preOrderSubtitle.trim()
          : current.preOrderSubtitle,
      preOrderDescription:
        typeof dto.preOrderDescription === 'string'
          ? dto.preOrderDescription.trim()
          : current.preOrderDescription,
      preOrderBullets: Array.isArray(dto.preOrderBullets)
        ? dto.preOrderBullets.map((b) => b.trim()).filter((b) => b.length > 0)
        : current.preOrderBullets,
      preOrderSteps: Array.isArray(dto.preOrderSteps)
        ? dto.preOrderSteps.map((s) => s.trim()).filter((s) => s.length > 0)
        : current.preOrderSteps,
      preOrderFormTitle:
        typeof dto.preOrderFormTitle === 'string'
          ? dto.preOrderFormTitle.trim()
          : current.preOrderFormTitle,
      preOrderFormSubtitle:
        typeof dto.preOrderFormSubtitle === 'string'
          ? dto.preOrderFormSubtitle.trim()
          : current.preOrderFormSubtitle,
      preOrderTypes: Array.isArray(dto.preOrderTypes)
        ? dto.preOrderTypes.map((t) => t.trim()).filter((t) => t.length > 0)
        : current.preOrderTypes,
      preOrderSubmitLabel:
        typeof dto.preOrderSubmitLabel === 'string'
          ? dto.preOrderSubmitLabel.trim()
          : current.preOrderSubmitLabel,
      orderMessageTemplate:
        typeof dto.orderMessageTemplate === 'string'
          ? dto.orderMessageTemplate
          : current.orderMessageTemplate,
      preOrderMessageTemplate:
        typeof dto.preOrderMessageTemplate === 'string'
          ? dto.preOrderMessageTemplate
          : current.preOrderMessageTemplate,
      visitEnabled:
        typeof dto.visitEnabled === 'boolean'
          ? dto.visitEnabled
          : current.visitEnabled,
      visitEyebrow:
        typeof dto.visitEyebrow === 'string'
          ? dto.visitEyebrow.trim()
          : current.visitEyebrow,
      visitTitle:
        typeof dto.visitTitle === 'string'
          ? dto.visitTitle.trim()
          : current.visitTitle,
      visitDeliveryNote:
        typeof dto.visitDeliveryNote === 'string'
          ? dto.visitDeliveryNote.trim()
          : current.visitDeliveryNote,
      visitMapUrl:
        typeof dto.visitMapUrl === 'string'
          ? dto.visitMapUrl.trim()
          : current.visitMapUrl,
      visitImageUrl:
        typeof dto.visitImageUrl === 'string'
          ? dto.visitImageUrl.trim()
          : current.visitImageUrl,
      visitCardEyebrow:
        typeof dto.visitCardEyebrow === 'string'
          ? dto.visitCardEyebrow.trim()
          : current.visitCardEyebrow,
      visitCtaLabel:
        typeof dto.visitCtaLabel === 'string'
          ? dto.visitCtaLabel.trim()
          : current.visitCtaLabel,
      tetThemeEnabled:
        typeof dto.tetThemeEnabled === 'boolean'
          ? dto.tetThemeEnabled
          : current.tetThemeEnabled,
      tetTopBannerText:
        typeof dto.tetTopBannerText === 'string'
          ? dto.tetTopBannerText.trim()
          : current.tetTopBannerText,
      tetWishes: Array.isArray(dto.tetWishes)
        ? dto.tetWishes.map((w, idx) => ({
            tag: w.tag.trim() || `Lộc ${idx + 1}`,
            title: w.title.trim(),
            body: w.body.trim(),
          }))
        : current.tetWishes,
      shippingFee:
        dto.shippingFee !== undefined
          ? this.assertValidShippingFee(dto.shippingFee)
          : current.shippingFee,
      paymentTimeoutMinutes:
        dto.paymentTimeoutMinutes !== undefined
          ? this.assertValidTimeoutMinutes(dto.paymentTimeoutMinutes)
          : current.paymentTimeoutMinutes,
      blockedDeliveryDates:
        dto.blockedDeliveryDates !== undefined
          ? sanitizeBlockedDates(dto.blockedDeliveryDates)
          : current.blockedDeliveryDates,
    };

    await this.persistSettingsPayload(cleanPayload);

    // AUD-01: Ghi audit thay đổi cấu hình (không gửi email — MAIL-04, ASM-21)
    await this.auditService?.record({
      actor,
      action: 'SETTINGS_UPDATED',
      entityType: 'SiteSetting',
      entityId: STOREFRONT_SETTING_KEY,
      oldValue: {
        brandName: current.brandName,
        shippingFee: current.shippingFee,
        paymentTimeoutMinutes: current.paymentTimeoutMinutes,
        blockedDeliveryDates: current.blockedDeliveryDates,
        tetThemeEnabled: current.tetThemeEnabled,
      },
      newValue: {
        brandName: cleanPayload.brandName,
        shippingFee: cleanPayload.shippingFee,
        paymentTimeoutMinutes: cleanPayload.paymentTimeoutMinutes,
        blockedDeliveryDates: cleanPayload.blockedDeliveryDates,
        tetThemeEnabled: cleanPayload.tetThemeEnabled,
      },
      note: 'Cập nhật cài đặt cửa hàng & vận hành.',
    });

    return cleanPayload;
  }

  /**
   * Cập nhật riêng cấu hình vận hành: phí ship, ngày nghỉ giao, thời hạn thanh toán (CFG-01..03).
   */
  async updateOperationalSettings(
    dto: UpdateOperationalSettingsDto,
    actor: AuditActor = SYSTEM_ACTOR,
  ): Promise<SiteSettingsPayload> {
    const current = await this.getStorefrontSettings();
    const next: SiteSettingsPayload = {
      ...current,
      shippingFee:
        dto.shippingFee !== undefined
          ? this.assertValidShippingFee(dto.shippingFee)
          : current.shippingFee,
      paymentTimeoutMinutes:
        dto.paymentTimeoutMinutes !== undefined
          ? this.assertValidTimeoutMinutes(dto.paymentTimeoutMinutes)
          : current.paymentTimeoutMinutes,
      blockedDeliveryDates:
        dto.blockedDeliveryDates !== undefined
          ? sanitizeBlockedDates(dto.blockedDeliveryDates)
          : current.blockedDeliveryDates,
    };

    await this.persistSettingsPayload(next);

    await this.auditService?.record({
      actor,
      action: 'OPERATIONAL_SETTINGS_UPDATED',
      entityType: 'SiteSetting',
      entityId: STOREFRONT_SETTING_KEY,
      oldValue: {
        shippingFee: current.shippingFee,
        paymentTimeoutMinutes: current.paymentTimeoutMinutes,
        blockedDeliveryDates: current.blockedDeliveryDates,
      },
      newValue: {
        shippingFee: next.shippingFee,
        paymentTimeoutMinutes: next.paymentTimeoutMinutes,
        blockedDeliveryDates: next.blockedDeliveryDates,
      },
      note: `Cập nhật vận hành (ship: ${current.shippingFee} → ${next.shippingFee}, hạn QR: ${current.paymentTimeoutMinutes} → ${next.paymentTimeoutMinutes} phút).`,
    });

    return next;
  }

  private assertValidShippingFee(raw: number): number {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 0 || n > 200000) {
      throw new BadRequestException(
        'Phí giao hàng phải là số nguyên VND từ 0 đến 200.000đ.',
      );
    }
    return n;
  }

  private assertValidTimeoutMinutes(raw: number): number {
    const n = Number(raw);
    if (!Number.isInteger(n) || n < 5 || n > 30) {
      throw new BadRequestException(
        'Thời hạn thanh toán phải là số nguyên từ 5 đến 30 phút.',
      );
    }
    return n;
  }

  private async persistSettingsPayload(
    payload: SiteSettingsPayload,
  ): Promise<void> {
    const existing = await this.settingRepo.findOne({
      where: { settingKey: STOREFRONT_SETTING_KEY },
    });

    if (existing) {
      existing.valueJson = JSON.stringify(payload);
      await this.settingRepo.save(existing);
    } else {
      const created = this.settingRepo.create({
        settingKey: STOREFRONT_SETTING_KEY,
        valueJson: JSON.stringify(payload),
      });
      await this.settingRepo.save(created);
    }
  }
}
