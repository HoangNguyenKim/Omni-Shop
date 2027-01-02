import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnApplicationShutdown,
  Optional,
} from '@nestjs/common';
import { AdminAuthService } from '../admin/admin-auth.service.js';
import { PaymentsService } from './payments.service.js';

const EXPIRY_POLL_INTERVAL_MS = 30 * 1000; // 30 giây (CONC-08)
const AUTH_PURGE_INTERVAL_MS = 60 * 60 * 1000; // 1 giờ dọn OTP & phiên cũ

@Injectable()
export class OrderExpiryJob
  implements OnApplicationBootstrap, OnApplicationShutdown
{
  private readonly logger = new Logger(OrderExpiryJob.name);
  private expiryTimer: NodeJS.Timeout | null = null;
  private authPurgeTimer: NodeJS.Timeout | null = null;
  private runningExpiry = false;

  constructor(
    private readonly paymentsService: PaymentsService,
    @Optional() private readonly adminAuthService?: AdminAuthService,
  ) {}

  onApplicationBootstrap(): void {
    if (process.env.NODE_ENV === 'test' || process.env.VITEST === 'true') {
      return;
    }

    this.expiryTimer = setInterval(() => {
      void this.runExpirySweep();
    }, EXPIRY_POLL_INTERVAL_MS);
    this.expiryTimer.unref();

    this.authPurgeTimer = setInterval(() => {
      void this.runAuthPurge();
    }, AUTH_PURGE_INTERVAL_MS);
    this.authPurgeTimer.unref();
  }

  onApplicationShutdown(): void {
    if (this.expiryTimer) {
      clearInterval(this.expiryTimer);
      this.expiryTimer = null;
    }
    if (this.authPurgeTimer) {
      clearInterval(this.authPurgeTimer);
      this.authPurgeTimer = null;
    }
  }

  async runExpirySweep(): Promise<number> {
    if (this.runningExpiry) return 0;
    this.runningExpiry = true;
    try {
      const count = await this.paymentsService.expireOverdueOrders();
      if (count > 0) {
        this.logger.log(`Đã tự động hết hạn ${count} đơn quá hạn thanh toán QR.`);
      }
      return count;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Lỗi job hết hạn đơn hàng: ${msg}`);
      return 0;
    } finally {
      this.runningExpiry = false;
    }
  }

  private async runAuthPurge(): Promise<void> {
    if (!this.adminAuthService) return;
    try {
      const res = await this.adminAuthService.purgeExpiredAuthRecords();
      if (res.deletedOtps > 0 || res.deletedSessions > 0) {
        this.logger.log(
          `Đã dọn dẹp ${res.deletedOtps} OTP cũ và ${res.deletedSessions} phiên quản trị cũ.`,
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.logger.error(`Lỗi job dọn dẹp OTP/Session: ${msg}`);
    }
  }
}
