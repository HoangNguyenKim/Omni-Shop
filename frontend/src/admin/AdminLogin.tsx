import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  Mail,
  Phone,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent, type MouseEvent } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  adminRequestOtp,
  adminVerifyOtp,
  type AdminSessionUser,
} from '../services/api';
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS } from './adminUtils';

interface AdminLoginProps {
  onLoginSuccess: (user: AdminSessionUser) => void;
  onNavigateHome: () => void;
  sessionNotice?: string | null;
}

export function AdminLogin({
  onLoginSuccess,
  onNavigateHome,
  sessionNotice,
}: AdminLoginProps) {
  const { settings } = useSiteSettings();
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [cooldownSec, setCooldownSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSec <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSec((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSec]);

  const handleRequestOtp = async (e?: FormEvent<HTMLFormElement>) => {
    e?.preventDefault();
    const trimmedPhone = phone.trim();
    if (!trimmedPhone) {
      setErrorMessage('Vui lòng nhập số điện thoại quản trị.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await adminRequestOtp(trimmedPhone);
      setStep('otp');
      setOtpCode('');
      setCooldownSec(res.cooldownSeconds || 60);
      setInfoMessage(
        `Đã gửi mã OTP 6 số tới các email tin cậy (hiệu lực ${Math.round(
          (res.expiresInSeconds || 300) / 60,
        )} phút).`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Không thể gửi mã OTP. Vui lòng thử lại.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const cleanCode = otpCode.replace(/\D/g, '');
    if (cleanCode.length !== 6) {
      setErrorMessage('Vui lòng nhập đủ 6 chữ số OTP từ email tin cậy.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const user = await adminVerifyOtp(phone, cleanCode);
      onLoginSuccess(user);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Mã OTP không đúng hoặc đã hết hạn.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBackClick = (e: MouseEvent<HTMLAnchorElement>) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    onNavigateHome();
  };

  return (
    <div className="min-h-[100dvh] flex flex-col justify-center items-center bg-[#F4F1EA] text-[#222423] p-4 min-[380px]:p-6 sm:p-10 overflow-x-clip">
      <div className="w-full max-w-[430px]">
        <div className="flex items-center justify-between gap-2 mb-4">
          <a
            href="/"
            onClick={handleBackClick}
            className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-[#4A4D4A] hover:text-[#283E30] no-underline transition-colors"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span>Quay về trang cửa hàng</span>
          </a>

          <span className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
            {settings.brandName}
          </span>
        </div>

        <div className="bg-[#FFFFFF] rounded-[12px] border border-[#222423]/10 p-6 min-[380px]:p-7 sm:p-9 shadow-[0_20px_50px_-20px_rgba(24,34,29,0.12)]">
          <div className="mb-6 flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-[10px] bg-[#283E30] text-[#FAF7F2] flex items-center justify-center shadow-sm shrink-0">
              {settings.logoUrl ? (
                <img
                  src={settings.logoUrl}
                  alt={settings.brandName}
                  className="w-7 h-7 object-contain rounded-[3px]"
                />
              ) : (
                <ShieldCheck className="w-5 h-5" strokeWidth={2} />
              )}
            </div>

            <div className="min-w-0">
              <p className="m-0 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#B57B14]">
                QUẢN LÝ CỬA HÀNG · XÁC THỰC OTP
              </p>
              <h1 className="m-0 mt-0.5 font-serif text-[23px] sm:text-[25px] leading-[1.2] text-[#222423] truncate">
                Đăng nhập Quản trị
              </h1>
            </div>
          </div>

          {sessionNotice && !errorMessage && (
            <div
              role="status"
              className="mb-4 p-3.5 rounded-[8px] bg-[#D99B26]/12 border border-[#D99B26]/35 text-[#6D4705] text-[13px] leading-[1.5] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#B57B14]" />
              <span className="min-w-0 break-words">{sessionNotice}</span>
            </div>
          )}

          {infoMessage && step === 'otp' && !errorMessage && (
            <div
              role="status"
              className="mb-4 p-3.5 rounded-[8px] bg-emerald-600/10 border border-emerald-600/25 text-emerald-950 text-[13px] leading-[1.5] flex items-start gap-2.5"
            >
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700" />
              <span className="min-w-0 break-words">{infoMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-[8px] bg-[#B83B2B]/8 border border-[#B83B2B]/30 text-[#9A2E20] text-[13.5px] leading-[1.5] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#B83B2B]" />
              <span className="min-w-0 break-words">{errorMessage}</span>
            </div>
          )}

          {step === 'phone' ? (
            <form onSubmit={handleRequestOtp} className="space-y-4" noValidate>
              <div>
                <label htmlFor="admin-phone" className={ADMIN_LABEL_CLASS}>
                  Số điện thoại quản trị
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-[#6E716D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="VD: 0912345678"
                    className={`${ADMIN_INPUT_CLASS} pl-10 price-num`}
                    disabled={submitting}
                  />
                </div>
                <p className="m-0 mt-1.5 text-[12px] text-[#6E716D] leading-relaxed flex items-start gap-1.5">
                  <Mail className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#283E30]" />
                  <span>
                    Mã OTP 6 số sẽ được gửi tới các email tin cậy của cửa hàng (hiệu lực 5 phút, chỉ dùng 1 lần).
                  </span>
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-step w-full h-12 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[15px] font-semibold inline-flex items-center justify-center gap-2 border-0 cursor-pointer shadow-[0_10px_24px_-10px_rgba(40,62,48,0.55)] mt-2"
              >
                <Mail className="w-4 h-4 shrink-0" />
                <span>{submitting ? 'Đang gửi mã OTP...' : 'Gửi mã OTP'}</span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-4" noValidate>
              <div className="px-3.5 py-2.5 rounded-[8px] bg-[#F7F5F0] border border-[#222423]/10 flex items-center justify-between gap-2 text-[13px]">
                <span className="text-[#4A4D4A]">
                  SĐT: <strong className="text-[#222423] price-num">{phone}</strong>
                </span>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setStep('phone');
                    setOtpCode('');
                    setErrorMessage(null);
                    setInfoMessage(null);
                  }}
                  className="text-[12.5px] font-semibold text-[#283E30] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  Đổi SĐT
                </button>
              </div>

              <div>
                <label htmlFor="admin-otp-code" className={ADMIN_LABEL_CLASS}>
                  Mã xác thực OTP (6 chữ số)
                </label>
                <div className="relative">
                  <KeyRound className="w-4 h-4 text-[#6E716D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-otp-code"
                    name="otpCode"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    value={otpCode}
                    onChange={(e) =>
                      setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                    }
                    placeholder="Nhập 6 số OTP"
                    className={`${ADMIN_INPUT_CLASS} pl-10 tracking-[0.28em] font-bold text-[18px] price-num`}
                    disabled={submitting}
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || otpCode.length !== 6}
                className="btn-step w-full h-12 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[15px] font-semibold inline-flex items-center justify-center gap-2 border-0 cursor-pointer shadow-[0_10px_24px_-10px_rgba(40,62,48,0.55)]"
              >
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>{submitting ? 'Đang xác thực...' : 'Xác nhận & Đăng nhập'}</span>
              </button>

              <div className="pt-1 flex items-center justify-between text-[12.5px] text-[#6E716D]">
                <span>Chưa nhận được email?</span>
                <button
                  type="button"
                  disabled={submitting || cooldownSec > 0}
                  onClick={() => void handleRequestOtp()}
                  className="inline-flex items-center gap-1 font-semibold text-[#283E30] disabled:text-[#6E716D]/60 bg-transparent border-0 p-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>
                    {cooldownSec > 0
                      ? `Gửi lại sau ${cooldownSec}s`
                      : 'Gửi lại mã OTP'}
                  </span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
