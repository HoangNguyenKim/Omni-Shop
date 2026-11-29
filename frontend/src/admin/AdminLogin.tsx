import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useState, type FormEvent, type MouseEvent } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { adminLogin } from '../services/api';
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS } from './adminUtils';

interface AdminLoginProps {
  onLoginSuccess: (result: { username: string; offlineDemo?: boolean }) => void;
  onNavigateHome: () => void;
}

export function AdminLogin({ onLoginSuccess, onNavigateHome }: AdminLoginProps) {
  const { settings } = useSiteSettings();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedUser = username.trim();
    if (!trimmedUser || !password) {
      setErrorMessage('Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
      return;
    }

    setSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await adminLogin(trimmedUser, password);
      onLoginSuccess(res);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Đăng nhập không thành công. Vui lòng kiểm tra lại thông tin.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickFill = () => {
    setUsername('admin');
    setPassword('Admin@123456');
    setErrorMessage(null);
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
      <div className="w-full max-w-[420px]">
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
                QUẢN LÝ CỬA HÀNG
              </p>
              <h1 className="m-0 mt-0.5 font-serif text-[24px] sm:text-[26px] leading-[1.2] text-[#222423] truncate">
                Đăng nhập Quản trị
              </h1>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-5 p-3.5 rounded-[8px] bg-[#B83B2B]/8 border border-[#B83B2B]/30 text-[#9A2E20] text-[13.5px] leading-[1.5] flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-[#B83B2B]" />
              <span className="min-w-0 break-words">{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="admin-username" className={ADMIN_LABEL_CLASS}>
                Tên đăng nhập
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-[#6E716D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tài khoản quản trị"
                  className={`${ADMIN_INPUT_CLASS} pl-10`}
                  disabled={submitting}
                />
              </div>
            </div>

            <div>
              <label htmlFor="admin-password" className={ADMIN_LABEL_CLASS}>
                Mật khẩu
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#6E716D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  className={`${ADMIN_INPUT_CLASS} pl-10 pr-11`}
                  disabled={submitting}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  className="absolute right-0 top-0 w-11 h-11 flex items-center justify-center text-[#6E716D] hover:text-[#222423] bg-transparent border-0 cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn-step w-full h-12 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[15px] font-semibold inline-flex items-center justify-center gap-2 border-0 cursor-pointer shadow-[0_10px_24px_-10px_rgba(40,62,48,0.55)] mt-2"
            >
              <Lock className="w-4 h-4 shrink-0" />
              <span>{submitting ? 'Đang xác thực...' : 'Đăng nhập'}</span>
            </button>
          </form>

          {import.meta.env.DEV && (
            <div className="mt-5 p-3.5 rounded-[10px] bg-[#F7F5F0] border border-[#222423]/10 flex flex-col min-[400px]:flex-row min-[400px]:items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="m-0 text-[11.5px] font-semibold text-[#283E30] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-[#D99B26] shrink-0" />
                  <span>Tài khoản mặc định (DEV)</span>
                </p>
                <p className="m-0 mt-0.5 text-[12.5px] text-[#4A4D4A] truncate">
                  <code className="font-semibold text-[#222423]">admin</code>
                  {' / '}
                  <code className="font-semibold text-[#222423]">Admin@123456</code>
                </p>
              </div>

              <button
                type="button"
                onClick={handleQuickFill}
                className="btn-step h-8.5 px-3 rounded-[6px] bg-[#FFFFFF] hover:bg-[#EFECE4] border border-[#283E30]/25 text-[#283E30] text-[12px] font-semibold cursor-pointer shrink-0"
              >
                Điền nhanh
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
