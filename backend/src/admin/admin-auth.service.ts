import {
  HttpException,
  HttpStatus,
  Injectable,
  Optional,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { randomInt } from 'node:crypto';
import { DataSource, In, LessThan, MoreThanOrEqual } from 'typeorm';
import { AuditService } from '../audit/audit.service.js';
import { AuditLog } from '../audit/entities/audit-log.entity.js';
import {
  findAdminByPhone,
  getTrustedEmailsFromEnv,
  normalizeVietnamesePhone,
} from '../common/env-config.util.js';
import { MailService } from '../mail/mail.service.js';
import { AdminSession } from './entities/admin-session.entity.js';
import { OtpCode } from './entities/otp-code.entity.js';
import { RequestAdminOtpDto, VerifyAdminOtpDto } from './dto/admin-auth.dto.js';
import {
  ADMIN_SESSION_IDLE_MS,
  ADMIN_SESSION_MAX_MS,
  ADMIN_SESSION_TOUCH_INTERVAL_MS,
  type AdminSessionPayload,
  generateRawSessionToken,
  hashSecretValue,
  timingSafeEqualHex,
} from './token.util.js';

export const OTP_TTL_MS = 5 * 60 * 1000; // 5 phút (AUTH-04)
export const OTP_COOLDOWN_MS = 60 * 1000; // 60 giây (AUTH-07)
export const MAX_OTP_PER_HOUR_PER_PHONE = 5; // (AUTH-07)
export const MAX_OTP_PER_HOUR_PER_IP = 20; // (AUTH-07)
export const MAX_VERIFY_FAILS_15M_PER_IP = 30;
export const MAX_WRONG_ATTEMPTS_PER_OTP = 5; // (AUTH-07)
export const MAX_WRONG_ATTEMPTS_15M_PER_PHONE = 10; // (AUTH-07)
export const WRONG_ATTEMPTS_WINDOW_MS = 15 * 60 * 1000; // 15 phút (AUTH-07)

export interface RequestMeta {
  ip?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AdminAuthService {
  // Tuần tự hoá theo SĐT trong cùng process (kết hợp advisory lock PostgreSQL ở DB — CONC-13)
  private readonly phoneLocks = new Map<string, Promise<unknown>>();

  constructor(
    private readonly dataSource: DataSource,
    private readonly mailService: MailService,
    @Optional() private readonly auditService?: AuditService,
  ) {}

  private runSerializedByPhone<T>(
    phone: string,
    task: () => Promise<T>,
  ): Promise<T> {
    const prev = this.phoneLocks.get(phone) ?? Promise.resolve();
    const next = prev.then(task, task);
    const cleanup = next.then(
      () => undefined,
      () => undefined,
    );
    this.phoneLocks.set(phone, cleanup);
    void cleanup.finally(() => {
      if (this.phoneLocks.get(phone) === cleanup) {
        this.phoneLocks.delete(phone);
      }
    });
    return next;
  }

  private async acquirePhoneAdvisoryLock(
    manager: DataSource['manager'],
    phone: string,
  ): Promise<void> {
    if (this.dataSource.options?.type === 'postgres') {
      await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
        `otp:${phone}`,
      ]);
    }
  }

  /**
   * Đếm số lần nhập sai OTP thực tế trong 15 phút gần nhất và kiểm tra khoá 15 phút (AUTH-07).
   */
  private async getPhoneLockoutState(
    manager: DataSource['manager'],
    phone: string,
    now: Date,
  ): Promise<{ locked: boolean; wrongAttempts15m: number }> {
    const fifteenMinAgo = new Date(now.getTime() - WRONG_ATTEMPTS_WINDOW_MS);
    const auditRepo = manager.getRepository(AuditLog);

    const activeLock = await auditRepo.count({
      where: {
        actorPhone: phone,
        action: 'ADMIN_LOGIN_LOCKED',
        createdAt: MoreThanOrEqual(fifteenMinAgo),
      },
    });
    const wrongAttempts15m = await auditRepo.count({
      where: {
        actorPhone: phone,
        action: 'OTP_VERIFY_FAILED',
        createdAt: MoreThanOrEqual(fifteenMinAgo),
      },
    });

    return {
      locked: activeLock > 0 || wrongAttempts15m >= MAX_WRONG_ATTEMPTS_15M_PER_PHONE,
      wrongAttempts15m,
    };
  }

  /**
   * Giới hạn tần suất theo IP trong DB (áp dụng trước cả bước tra ADMIN_USERS để chống dò SĐT & bơm log).
   */
  private async assertIpRequestLimit(
    ip: string | null | undefined,
    now: Date,
    manager: DataSource['manager'] = this.dataSource.manager,
  ): Promise<void> {
    if (!ip) return;
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
    const otpCount = await manager.getRepository(OtpCode).count({
      where: {
        requestIp: ip,
        createdAt: MoreThanOrEqual(oneHourAgo),
      },
    });
    const failedProbeCount = await manager.getRepository(AuditLog).count({
      where: {
        ip,
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'AdminAuth',
        createdAt: MoreThanOrEqual(oneHourAgo),
      },
    });

    if (otpCount + failedProbeCount >= MAX_OTP_PER_HOUR_PER_IP) {
      throw new HttpException(
        'Địa chỉ mạng này đã yêu cầu mã OTP quá giới hạn cho phép (20 lần/giờ). Vui lòng thử lại sau.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async assertIpVerifyLimit(
    ip: string | null | undefined,
    now: Date,
    manager: DataSource['manager'] = this.dataSource.manager,
  ): Promise<void> {
    if (!ip) return;
    const fifteenMinAgo = new Date(now.getTime() - WRONG_ATTEMPTS_WINDOW_MS);
    const failCount = await manager.getRepository(AuditLog).count({
      where: {
        ip,
        action: In(['OTP_VERIFY_FAILED', 'ADMIN_LOGIN_FAILED']),
        entityType: 'AdminAuth',
        createdAt: MoreThanOrEqual(fifteenMinAgo),
      },
    });
    if (failCount >= MAX_VERIFY_FAILS_15M_PER_IP) {
      throw new HttpException(
        'Địa chỉ mạng này đã thử xác thực quá nhiều lần. Vui lòng thử lại sau 15 phút.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /**
   * Bước 1 đăng nhập admin: kiểm tra giới hạn IP, kiểm tra SĐT thuộc ADMIN_USERS và gửi OTP 6 số.
   * (AUTH-01..07, AUTH-11, AUTH-13, MAIL-02, MAIL-06, CONC-13, EDGE-49..56, EDGE-85)
   */
  async requestOtp(
    dto: RequestAdminOtpDto,
    meta: RequestMeta = {},
    now = new Date(),
  ): Promise<{ sent: true; expiresInSeconds: number; cooldownSeconds: number }> {
    // Kiểm tra giới hạn IP trong DB trước cả bước kiểm tra ADMIN_USERS (AUTH-03, AUTH-07)
    await this.assertIpRequestLimit(meta.ip, now);

    const normalizedPhone = normalizeVietnamesePhone(dto.phone);
    const adminEntry = normalizedPhone ? findAdminByPhone(normalizedPhone) : null;

    if (!normalizedPhone || !adminEntry) {
      await this.auditService?.record({
        actor: {
          name: 'Không xác định',
          phone: normalizedPhone ?? dto.phone.trim().slice(0, 25),
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'AdminAuth',
        note: 'Số điện thoại không có trong ADMIN_USERS (không gửi OTP).',
        createdAt: now,
      });
      throw new UnauthorizedException(
        'Số điện thoại không được phép đăng nhập.',
      );
    }

    const trustedEmails = getTrustedEmailsFromEnv();
    if (trustedEmails.length === 0) {
      await this.auditService?.record({
        actor: {
          name: adminEntry.name,
          phone: adminEntry.phone,
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
        action: 'OTP_SEND_FAILED',
        entityType: 'AdminAuth',
        note: 'TRUSTED_EMAILS rỗng hoặc không hợp lệ.',
        createdAt: now,
      });
      throw new ServiceUnavailableException(
        'Không gửi được mã, vui lòng thử lại sau.',
      );
    }

    // Tạo OTP nguyên tử trong transaction DB trước, rồi gửi SMTP bên ngoài transaction (CONC-13, CONC-17)
    const { otpId, plainOtp } = await this.runSerializedByPhone(
      adminEntry.phone,
      () =>
        this.dataSource.transaction(async (manager) => {
          await this.acquirePhoneAdvisoryLock(manager, adminEntry.phone);
          await this.assertIpRequestLimit(meta.ip, now, manager);

          const otpRepo = manager.getRepository(OtpCode);
          const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

          // Kiểm tra khoá tạm 15 phút tính theo thời điểm nhập sai thật (AUTH-07)
          const lockState = await this.getPhoneLockoutState(
            manager,
            adminEntry.phone,
            now,
          );
          if (lockState.locked) {
            throw new HttpException(
              'Số điện thoại đang tạm khoá 15 phút do nhập sai OTP quá nhiều lần. Vui lòng thử lại sau.',
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }

          // Giới hạn 5 lần gửi/giờ/SĐT
          const phoneHourlyRows = await otpRepo.find({
            where: {
              phone: adminEntry.phone,
              createdAt: MoreThanOrEqual(oneHourAgo),
            },
            order: { createdAt: 'DESC', id: 'DESC' },
          });

          if (phoneHourlyRows.length >= MAX_OTP_PER_HOUR_PER_PHONE) {
            throw new HttpException(
              'Bạn đã yêu cầu mã OTP quá 5 lần trong 1 giờ. Vui lòng thử lại sau.',
              HttpStatus.TOO_MANY_REQUESTS,
            );
          }

          // Kiểm tra cooldown 60 giây
          const latestOtp = phoneHourlyRows[0];
          if (latestOtp) {
            const elapsedMs = now.getTime() - latestOtp.createdAt.getTime();
            if (elapsedMs < OTP_COOLDOWN_MS) {
              const remainingSec = Math.max(
                1,
                Math.ceil((OTP_COOLDOWN_MS - elapsedMs) / 1000),
              );
              throw new HttpException(
                `Vui lòng chờ ${remainingSec} giây trước khi yêu cầu gửi lại mã OTP.`,
                HttpStatus.TOO_MANY_REQUESTS,
              );
            }
          }

          // Vô hiệu mọi mã OTP cũ chưa dùng của SĐT này (mỗi SĐT chỉ có 1 OTP hiệu lực — AUTH-04)
          await otpRepo
            .createQueryBuilder()
            .update(OtpCode)
            .set({ consumedAt: now })
            .where('phone = :phone AND consumedAt IS NULL', {
              phone: adminEntry.phone,
            })
            .execute();

          const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
          const codeHash = hashSecretValue(`${adminEntry.phone}:${code}`, 'otp');
          const expiresAt = new Date(now.getTime() + OTP_TTL_MS);

          const created = otpRepo.create({
            phone: adminEntry.phone,
            codeHash,
            expiresAt,
            attempts: 0,
            consumedAt: null,
            createdAt: now,
            requestIp: meta.ip ? meta.ip.slice(0, 64) : null,
          });
          const saved = await otpRepo.save(created);
          return { otpId: saved.id, plainOtp: code };
        }),
    );

    // Gửi email OTP ra ngoài transaction (CONC-17)
    try {
      await this.mailService.sendAdminOtpEmail({
        adminName: adminEntry.name,
        adminPhone: adminEntry.phone,
        otpCode: plainOtp,
        expiresMinutes: Math.round(OTP_TTL_MS / 60000),
        ip: meta.ip,
        requestedAt: now,
      });

      await this.auditService?.record({
        actor: {
          name: adminEntry.name,
          phone: adminEntry.phone,
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
        action: 'OTP_SENT',
        entityType: 'AdminAuth',
        entityId: otpId,
        note: `Đã gửi OTP tới ${trustedEmails.length} email tin cậy.`,
        createdAt: now,
      });

      return {
        sent: true,
        expiresInSeconds: Math.round(OTP_TTL_MS / 1000),
        cooldownSeconds: Math.round(OTP_COOLDOWN_MS / 1000),
      };
    } catch (err) {
      // Nếu gửi email thất bại: xoá dòng OTP vừa tạo để không tồn đọng và không chặn nhầm cooldown 60s (EDGE-50)
      await this.dataSource
        .getRepository(OtpCode)
        .delete({ id: otpId })
        .catch(() => undefined);

      await this.auditService?.record({
        actor: {
          name: adminEntry.name,
          phone: adminEntry.phone,
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
        action: 'OTP_SEND_FAILED',
        entityType: 'AdminAuth',
        entityId: otpId,
        note: 'Gửi email OTP thất bại (SMTP).',
        createdAt: now,
      });

      throw err;
    }
  }

  /**
   * Bước 2 đăng nhập admin: xác thực OTP 6 số nguyên tử và tạo phiên làm việc (cookie HttpOnly).
   * (AUTH-04..08, AUTH-13, CONC-13, EDGE-51..55, EDGE-86)
   */
  async verifyOtp(
    dto: VerifyAdminOtpDto,
    meta: RequestMeta = {},
    now = new Date(),
  ): Promise<{ rawToken: string; admin: { phone: string; name: string } }> {
    await this.assertIpVerifyLimit(meta.ip, now);

    const normalizedPhone = normalizeVietnamesePhone(dto.phone);
    const adminEntry = normalizedPhone ? findAdminByPhone(normalizedPhone) : null;

    if (!normalizedPhone || !adminEntry) {
      await this.auditService?.record({
        actor: {
          name: 'Không xác định',
          phone: normalizedPhone ?? dto.phone.trim().slice(0, 25),
          ip: meta.ip,
          userAgent: meta.userAgent,
        },
        action: 'ADMIN_LOGIN_FAILED',
        entityType: 'AdminAuth',
        note: 'Xác thực OTP từ SĐT không hợp lệ.',
        createdAt: now,
      });
      throw new UnauthorizedException('Mã OTP không đúng.');
    }

    const txResult = await this.runSerializedByPhone(adminEntry.phone, () =>
      this.dataSource.transaction(
        async (
          manager,
        ): Promise<
          | {
              ok: true;
              rawToken: string;
              admin: { phone: string; name: string };
            }
          | { ok: false; httpStatus: number; message: string }
        > => {
          await this.acquirePhoneAdvisoryLock(manager, adminEntry.phone);
          const otpRepo = manager.getRepository(OtpCode);
          const sessionRepo = manager.getRepository(AdminSession);

          // Kiểm tra khoá 15 phút theo thời điểm nhập sai thật (AUTH-07, EDGE-55)
          const lockState = await this.getPhoneLockoutState(
            manager,
            adminEntry.phone,
            now,
          );
          if (lockState.locked) {
            return {
              ok: false,
              httpStatus: HttpStatus.TOO_MANY_REQUESTS,
              message:
                'Bạn đã nhập sai OTP quá 10 lần trong 15 phút. Tài khoản tạm khoá 15 phút.',
            };
          }

          // Tìm OTP đang hiệu lực mới nhất của SĐT
          const activeOtp = await otpRepo
            .createQueryBuilder('otp')
            .where('otp.phone = :phone AND otp.consumedAt IS NULL', {
              phone: adminEntry.phone,
            })
            .orderBy('otp.createdAt', 'DESC')
            .addOrderBy('otp.id', 'DESC')
            .getOne();

          if (!activeOtp) {
            await this.auditService?.record(
              {
                actor: {
                  name: adminEntry.name,
                  phone: adminEntry.phone,
                  ip: meta.ip,
                  userAgent: meta.userAgent,
                },
                action: 'OTP_VERIFY_FAILED',
                entityType: 'AdminAuth',
                note: 'Không có mã OTP hiệu lực hoặc mã đã được sử dụng.',
                createdAt: now,
              },
              manager,
            );
            return {
              ok: false,
              httpStatus: HttpStatus.UNAUTHORIZED,
              message:
                'Mã OTP không đúng hoặc đã hết hạn. Vui lòng yêu cầu mã mới.',
            };
          }

          if (activeOtp.expiresAt.getTime() <= now.getTime()) {
            await otpRepo.update({ id: activeOtp.id }, { consumedAt: now });
            await this.auditService?.record(
              {
                actor: {
                  name: adminEntry.name,
                  phone: adminEntry.phone,
                  ip: meta.ip,
                  userAgent: meta.userAgent,
                },
                action: 'OTP_VERIFY_FAILED',
                entityType: 'AdminAuth',
                entityId: activeOtp.id,
                note: 'Mã OTP đã hết hạn 5 phút.',
                createdAt: now,
              },
              manager,
            );
            return {
              ok: false,
              httpStatus: HttpStatus.UNAUTHORIZED,
              message: 'Mã OTP đã hết hạn. Vui lòng yêu cầu gửi lại mã mới.',
            };
          }

          if (activeOtp.attempts >= MAX_WRONG_ATTEMPTS_PER_OTP) {
            await otpRepo.update({ id: activeOtp.id }, { consumedAt: now });
            return {
              ok: false,
              httpStatus: HttpStatus.UNAUTHORIZED,
              message:
                'Mã OTP đã bị vô hiệu do nhập sai quá 5 lần. Vui lòng yêu cầu mã mới.',
            };
          }

          const expectedHash = hashSecretValue(
            `${adminEntry.phone}:${dto.code.trim()}`,
            'otp',
          );
          const matched = timingSafeEqualHex(expectedHash, activeOtp.codeHash);

          if (!matched) {
            const nextAttempts = activeOtp.attempts + 1;
            const invalidateNow = nextAttempts >= MAX_WRONG_ATTEMPTS_PER_OTP;
            await otpRepo.update(
              { id: activeOtp.id },
              {
                attempts: nextAttempts,
                consumedAt: invalidateNow ? now : null,
              },
            );

            await this.auditService?.record(
              {
                actor: {
                  name: adminEntry.name,
                  phone: adminEntry.phone,
                  ip: meta.ip,
                  userAgent: meta.userAgent,
                },
                action: 'OTP_VERIFY_FAILED',
                entityType: 'AdminAuth',
                entityId: activeOtp.id,
                note: `Sai OTP (lần ${nextAttempts}/${MAX_WRONG_ATTEMPTS_PER_OTP}).`,
                createdAt: now,
              },
              manager,
            );

            if (lockState.wrongAttempts15m + 1 >= MAX_WRONG_ATTEMPTS_15M_PER_PHONE) {
              // Ghi mốc khoá 15 phút kể từ lần nhập sai thứ 10
              await this.auditService?.record(
                {
                  actor: {
                    name: adminEntry.name,
                    phone: adminEntry.phone,
                    ip: meta.ip,
                    userAgent: meta.userAgent,
                  },
                  action: 'ADMIN_LOGIN_LOCKED',
                  entityType: 'AdminAuth',
                  note: 'Bị khoá 15 phút do nhập sai OTP 10 lần trong 15 phút.',
                  createdAt: now,
                },
                manager,
              );
              return {
                ok: false,
                httpStatus: HttpStatus.TOO_MANY_REQUESTS,
                message:
                  'Bạn đã nhập sai OTP quá 10 lần trong 15 phút. Tài khoản tạm khoá 15 phút.',
              };
            }

            // AUTH-06: Sai OTP tuyệt đối không gửi email
            return {
              ok: false,
              httpStatus: HttpStatus.UNAUTHORIZED,
              message: invalidateNow
                ? 'Mã OTP không đúng (đã sai 5 lần). Mã đã bị vô hiệu, vui lòng yêu cầu mã mới.'
                : 'Mã OTP không đúng.',
            };
          }

          // Tiêu thụ OTP nguyên tử (compare-and-set — CONC-13, EDGE-86)
          const consumeResult = await otpRepo
            .createQueryBuilder()
            .update(OtpCode)
            .set({ consumedAt: now })
            .where(
              'id = :id AND consumedAt IS NULL AND attempts < :maxAttempts AND expiresAt > :now',
              {
                id: activeOtp.id,
                maxAttempts: MAX_WRONG_ATTEMPTS_PER_OTP,
                now,
              },
            )
            .execute();

          if (!consumeResult.affected || consumeResult.affected !== 1) {
            return {
              ok: false,
              httpStatus: HttpStatus.UNAUTHORIZED,
              message: 'Mã OTP không đúng hoặc đã được sử dụng.',
            };
          }

          // Tạo phiên làm việc admin trong DB (idle 30 phút, tối đa 12 giờ — AUTH-08)
          const rawToken = generateRawSessionToken();
          const tokenHash = hashSecretValue(rawToken, 'session');
          const session = sessionRepo.create({
            tokenHash,
            phone: adminEntry.phone,
            adminName: adminEntry.name,
            createdAt: now,
            lastActivityAt: now,
            expiresAt: new Date(now.getTime() + ADMIN_SESSION_MAX_MS),
            revokedAt: null,
            ip: meta.ip ? meta.ip.slice(0, 64) : null,
            userAgent: meta.userAgent ? meta.userAgent.slice(0, 300) : null,
          });
          const savedSession = await sessionRepo.save(session);

          await this.auditService?.record(
            {
              actor: {
                name: adminEntry.name,
                phone: adminEntry.phone,
                ip: meta.ip,
                userAgent: meta.userAgent,
              },
              action: 'ADMIN_LOGIN_SUCCESS',
              entityType: 'AdminSession',
              entityId: savedSession.id,
              note: 'Đăng nhập quản trị thành công bằng SĐT + OTP.',
              createdAt: now,
            },
            manager,
          );

          return {
            ok: true,
            rawToken,
            admin: {
              phone: adminEntry.phone,
              name: adminEntry.name,
            },
          };
        },
      ),
    );

    if (!txResult.ok) {
      if (txResult.httpStatus === HttpStatus.UNAUTHORIZED) {
        throw new UnauthorizedException(txResult.message);
      }
      throw new HttpException(txResult.message, txResult.httpStatus);
    }

    return {
      rawToken: txResult.rawToken,
      admin: txResult.admin,
    };
  }

  /**
   * Kiểm tra phiên admin từ cookie (AUTH-08, AUTH-09, AUTH-12, EDGE-57, EDGE-59).
   * Tiết chế ghi lastActivityAt (>= 60s mới cập nhật) và cho phép bỏ qua với endpoint polling ngầm.
   */
  async validateSession(
    rawToken: string | undefined | null,
    touchActivity = true,
    now = new Date(),
  ): Promise<AdminSessionPayload | null> {
    if (!rawToken || typeof rawToken !== 'string') {
      return null;
    }

    const tokenHash = hashSecretValue(rawToken, 'session');
    const sessionRepo = this.dataSource.getRepository(AdminSession);
    const session = await sessionRepo.findOne({ where: { tokenHash } });
    if (!session || session.revokedAt) {
      return null;
    }

    // Hết thời hạn tuyệt đối 12 giờ hoặc không thao tác quá 30 phút
    const idleElapsed = now.getTime() - session.lastActivityAt.getTime();
    if (
      now.getTime() >= session.expiresAt.getTime() ||
      idleElapsed > ADMIN_SESSION_IDLE_MS
    ) {
      await sessionRepo.update({ id: session.id }, { revokedAt: now });
      return null;
    }

    // AUTH-12: Nếu SĐT bị xoá khỏi ADMIN_USERS → từ chối ngay ở request kế tiếp
    const adminEntry = findAdminByPhone(session.phone);
    if (!adminEntry) {
      await sessionRepo.update({ id: session.id }, { revokedAt: now });
      return null;
    }

    if (touchActivity && idleElapsed >= ADMIN_SESSION_TOUCH_INTERVAL_MS) {
      await sessionRepo.update({ id: session.id }, { lastActivityAt: now });
    }

    return {
      sessionId: session.id,
      phone: adminEntry.phone,
      name: adminEntry.name,
    };
  }

  async getSessionStatus(
    rawToken: string | undefined,
    now = new Date(),
  ): Promise<
    | { authenticated: true; phone: string; name: string }
    | { authenticated: false }
  > {
    const payload = await this.validateSession(rawToken, false, now);
    if (!payload) {
      return { authenticated: false };
    }
    return {
      authenticated: true,
      phone: payload.phone,
      name: payload.name,
    };
  }

  /**
   * Đăng xuất: thu hồi phiên & ghi audit (AUTH-14).
   */
  async logout(
    rawToken: string | undefined,
    meta: RequestMeta = {},
    now = new Date(),
  ): Promise<void> {
    if (!rawToken) return;
    const tokenHash = hashSecretValue(rawToken, 'session');
    const sessionRepo = this.dataSource.getRepository(AdminSession);
    const session = await sessionRepo.findOne({ where: { tokenHash } });
    if (!session) return;

    if (!session.revokedAt) {
      await sessionRepo.update({ id: session.id }, { revokedAt: now });
    }

    await this.auditService?.record({
      actor: {
        name: session.adminName,
        phone: session.phone,
        ip: meta.ip,
        userAgent: meta.userAgent,
      },
      action: 'ADMIN_LOGOUT',
      entityType: 'AdminSession',
      entityId: session.id,
      note: 'Đăng xuất phiên quản trị.',
      createdAt: now,
    });
  }

  /**
   * Dọn dẹp OTP cũ (> 24h) và phiên đã hết hạn/thu hồi (> 7 ngày) để tránh phình bảng.
   */
  async purgeExpiredAuthRecords(
    now = new Date(),
  ): Promise<{ deletedOtps: number; deletedSessions: number }> {
    const otpCutoff = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const sessionCutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const otpRes = await this.dataSource
      .getRepository(OtpCode)
      .delete({ createdAt: LessThan(otpCutoff) });

    const sessionRes = await this.dataSource
      .getRepository(AdminSession)
      .createQueryBuilder()
      .delete()
      .from(AdminSession)
      .where('createdAt < :cutoff AND (revokedAt IS NOT NULL OR expiresAt < :now)', {
        cutoff: sessionCutoff,
        now,
      })
      .execute();

    return {
      deletedOtps: otpRes.affected ?? 0,
      deletedSessions: sessionRes.affected ?? 0,
    };
  }
}
