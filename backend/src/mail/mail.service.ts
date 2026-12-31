import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import {
  formatVietnamDateTime,
  formatVndInteger,
  getSmtpConfigFromEnv,
  getTrustedEmailsFromEnv,
  isMailDevPreviewEnabled,
  type SmtpConfig,
} from '../common/env-config.util.js';

export interface AdminOtpEmailPayload {
  adminName: string;
  adminPhone: string;
  otpCode: string;
  expiresMinutes: number;
  ip?: string | null;
  requestedAt?: Date;
}

export interface PriceChangeAlertPayload {
  productName: string;
  oldPrice: number;
  newPrice: number;
  adminName: string;
  adminPhone: string;
  ip?: string | null;
  changedAt?: Date;
}

export interface MailDeliveryResult {
  deliveredTo: string[];
  previewMode?: boolean;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function delayMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private cachedTransporter: Transporter | null = null;
  private cachedConfigSignature = '';

  private getTransporter(config: SmtpConfig): Transporter {
    const signature = `${config.host}:${config.port}:${config.secure}:${config.user}:${config.from}`;
    if (this.cachedTransporter && this.cachedConfigSignature === signature) {
      return this.cachedTransporter;
    }

    this.cachedTransporter = nodemailer.createTransport({
      host: config.host,
      port: config.port,
      secure: config.secure,
      auth:
        config.user || config.pass
          ? { user: config.user, pass: config.pass }
          : undefined,
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 12000,
    });
    this.cachedConfigSignature = signature;
    return this.cachedTransporter;
  }

  private async dispatchEmail(params: {
    to: string[];
    subject: string;
    text: string;
    html: string;
    isOtp?: boolean;
  }): Promise<MailDeliveryResult> {
    const smtp = getSmtpConfigFromEnv();
    if (!smtp) {
      if (isMailDevPreviewEnabled()) {
        // Chỉ hoạt động ngoài production khi bật MAIL_DEV_PREVIEW=true
        this.logger.warn(
          `[MAIL_DEV_PREVIEW] Gửi tới ${params.to.join(', ')} | Tiêu đề: ${params.subject}\n${params.text}`,
        );
        return { deliveredTo: params.to, previewMode: true };
      }
      throw new ServiceUnavailableException(
        'Hệ thống chưa cấu hình máy chủ gửi email (SMTP). Vui lòng liên hệ quản trị kỹ thuật.',
      );
    }

    const transporter = this.getTransporter(smtp);
    await transporter.sendMail({
      from: smtp.from,
      to: params.to.join(', '),
      subject: params.subject,
      text: params.text,
      html: params.html,
    });

    if (!params.isOtp) {
      this.logger.log(
        `Đã gửi email "${params.subject}" tới ${params.to.length} địa chỉ tin cậy.`,
      );
    } else {
      this.logger.log(
        `Đã gửi email mã đăng nhập admin tới ${params.to.length} địa chỉ tin cậy.`,
      );
    }

    return { deliveredTo: params.to };
  }

  /**
   * Gửi email OTP đăng nhập tới toàn bộ TRUSTED_EMAILS (MAIL-02, MAIL-05, MAIL-06).
   * Không log OTP rõ ở môi trường production.
   */
  async sendAdminOtpEmail(
    payload: AdminOtpEmailPayload,
  ): Promise<MailDeliveryResult> {
    const recipients = getTrustedEmailsFromEnv();
    if (recipients.length === 0) {
      this.logger.error(
        'Không thể gửi OTP: TRUSTED_EMAILS chưa được cấu hình hoặc không hợp lệ.',
      );
      throw new ServiceUnavailableException(
        'Không gửi được mã, vui lòng thử lại sau.',
      );
    }

    const timeText = formatVietnamDateTime(payload.requestedAt ?? new Date());
    const ipText = payload.ip?.trim() || 'Không xác định';
    const subject = '[OmniShop] Mã đăng nhập admin';

    const text = [
      'Yêu cầu đăng nhập trang quản trị OmniShop',
      '----------------------------------------',
      `Người yêu cầu: ${payload.adminName} (${payload.adminPhone})`,
      `Mã OTP 6 số: ${payload.otpCode}`,
      `Hiệu lực: ${payload.expiresMinutes} phút (chỉ dùng 1 lần)`,
      `Thời gian: ${timeText} (Giờ Việt Nam)`,
      `Địa chỉ IP: ${ipText}`,
      '----------------------------------------',
      'Nếu không phải bạn, hãy kiểm tra ngay và không chia sẻ mã này cho bất kỳ ai.',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; color: #222423; line-height: 1.6; max-width: 520px;">
        <h2 style="color: #9E1B1B; margin: 0 0 12px;">Mã đăng nhập quản trị OmniShop</h2>
        <p style="margin: 0 0 12px;">
          Có yêu cầu đăng nhập trang <strong>/admin</strong> từ tài khoản:
          <strong>${escapeHtml(payload.adminName)}</strong> (${escapeHtml(payload.adminPhone)}).
        </p>
        <div style="padding: 16px; background: #FAF7F2; border: 1px solid #E5B84B; border-radius: 6px; text-align: center; margin: 16px 0;">
          <div style="font-size: 13px; color: #6A615B; margin-bottom: 6px;">Mã xác thực OTP (hiệu lực ${payload.expiresMinutes} phút)</div>
          <div style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #9E1B1B;">${escapeHtml(payload.otpCode)}</div>
        </div>
        <p style="margin: 0 0 6px; font-size: 13px; color: #4A433F;">
          <strong>Thời gian:</strong> ${escapeHtml(timeText)} (Giờ Việt Nam)<br/>
          <strong>Địa chỉ IP:</strong> ${escapeHtml(ipText)}
        </p>
        <p style="margin: 14px 0 0; padding: 10px 12px; background: #FFF4F2; border-left: 3px solid #B83B2B; font-size: 13px; color: #7B1111;">
          <strong>Cảnh báo:</strong> Nếu không phải bạn, hãy kiểm tra ngay và tuyệt đối không cung cấp mã OTP này cho người khác.
        </p>
      </div>
    `;

    try {
      return await this.dispatchEmail({
        to: recipients,
        subject,
        text,
        html,
        isOtp: true,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Gửi email OTP thất bại: ${msg}`);
      throw new ServiceUnavailableException(
        'Không gửi được mã, vui lòng thử lại sau.',
      );
    }
  }

  /**
   * Gửi email cảnh báo thay đổi giá sản phẩm tới toàn bộ TRUSTED_EMAILS (MAIL-03, MAIL-04, EDGE-61).
   * Thử lại tối đa 3 lần khi lỗi tạm thời; không rollback giá nếu gửi lỗi.
   */
  async sendPriceChangeAlertEmail(
    payload: PriceChangeAlertPayload,
    maxRetries = 3,
    retryDelayMs = 800,
  ): Promise<boolean> {
    if (payload.oldPrice === payload.newPrice) {
      return false;
    }

    const recipients = getTrustedEmailsFromEnv();
    if (recipients.length === 0) {
      this.logger.error(
        `Không thể gửi cảnh báo đổi giá cho "${payload.productName}": TRUSTED_EMAILS trống.`,
      );
      return false;
    }

    const oldStr = formatVndInteger(payload.oldPrice);
    const newStr = formatVndInteger(payload.newPrice);
    const timeText = formatVietnamDateTime(payload.changedAt ?? new Date());
    const ipText = payload.ip?.trim() || 'Không xác định';
    const subject = `[OmniShop] Thay đổi giá: ${payload.productName}`;

    const text = [
      'Cảnh báo thay đổi giá sản phẩm — OmniShop',
      '----------------------------------------',
      `Món ăn: ${payload.productName}`,
      `Giá thay đổi: ${oldStr} → ${newStr}`,
      `Người thực hiện: ${payload.adminName} (${payload.adminPhone})`,
      `Thời gian: ${timeText} (Giờ Việt Nam)`,
      `Địa chỉ IP: ${ipText}`,
      '----------------------------------------',
      'Giá mới chỉ áp dụng cho các đơn tạo mới sau thời điểm thay đổi.',
    ].join('\n');

    const html = `
      <div style="font-family: Arial, sans-serif; color: #222423; line-height: 1.6; max-width: 520px;">
        <h2 style="color: #9E1B1B; margin: 0 0 12px;">Cảnh báo thay đổi giá món</h2>
        <div style="padding: 14px 16px; background: #FAF7F2; border: 1px solid #E5B84B; border-radius: 6px; margin-bottom: 14px;">
          <div style="font-size: 16px; font-weight: bold; color: #222423; margin-bottom: 6px;">${escapeHtml(payload.productName)}</div>
          <div style="font-size: 18px; font-weight: bold; color: #9E1B1B;">
            <span style="text-decoration: line-through; color: #6A615B; font-weight: normal;">${escapeHtml(oldStr)}</span>
            &nbsp;&rarr;&nbsp;
            <span>${escapeHtml(newStr)}</span>
          </div>
        </div>
        <p style="margin: 0; font-size: 13px; color: #4A433F;">
          <strong>Người đổi:</strong> ${escapeHtml(payload.adminName)} (${escapeHtml(payload.adminPhone)})<br/>
          <strong>Thời gian:</strong> ${escapeHtml(timeText)} (Giờ Việt Nam)<br/>
          <strong>Địa chỉ IP:</strong> ${escapeHtml(ipText)}
        </p>
      </div>
    `;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await this.dispatchEmail({
          to: recipients,
          subject,
          text,
          html,
        });
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        this.logger.error(
          `Gửi email đổi giá "${payload.productName}" thất bại (lần ${attempt}/${maxRetries}): ${msg}`,
        );
        if (attempt < maxRetries && retryDelayMs > 0) {
          await delayMs(retryDelayMs * attempt);
        }
      }
    }

    return false;
  }

  /**
   * Kích hoạt gửi email đổi giá bất đồng bộ sau khi DB commit (CONC-06, MAIL-03).
   */
  schedulePriceChangeAlert(payload: PriceChangeAlertPayload): void {
    if (payload.oldPrice === payload.newPrice) return;
    void this.sendPriceChangeAlertEmail(payload).catch((err) => {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Lỗi bất đồng bộ gửi email đổi giá: ${msg}`);
    });
  }
}
