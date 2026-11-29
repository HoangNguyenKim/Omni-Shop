import { Eye, EyeOff, KeyRound, LogOut } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { adminChangePassword } from '../services/api';
import { ADMIN_INPUT_CLASS, ADMIN_LABEL_CLASS } from './adminUtils';

interface SecurityTabProps {
  username: string;
  offlineDemo: boolean;
  onLogout: () => Promise<void>;
  showToast: (message: string, tone?: 'success' | 'error') => void;
}

export function SecurityTab({
  username,
  offlineDemo,
  onLogout,
  showToast,
}: SecurityTabProps) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setFormError('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.');
      return;
    }
    if (newPassword.length < 8) {
      setFormError('Mật khẩu mới phải có tối thiểu 8 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setFormError('Mật khẩu xác nhận không khớp với mật khẩu mới.');
      return;
    }
    if (newPassword === currentPassword) {
      setFormError('Mật khẩu mới cần khác với mật khẩu đang sử dụng.');
      return;
    }

    setSaving(true);
    try {
      await adminChangePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast('Đã đổi mật khẩu quản trị thành công ✓', 'success');
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Không thể đổi mật khẩu lúc này.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[520px] min-w-0">
      <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-7 border border-[#222423]/8 shadow-2xs space-y-5">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-[10px] bg-[#283E30] text-[#FAF7F2] flex items-center justify-center shrink-0 shadow-xs">
            <KeyRound className="w-5 h-5" strokeWidth={1.9} />
          </div>
          <div className="min-w-0">
            <h2 className="m-0 font-serif text-[21px] sm:text-[23px] text-[#222423] leading-tight">
              Đổi mật khẩu quản trị
            </h2>
            <p className="m-0 mt-1 text-[13px] text-[#6E716D]">
              Tài khoản đang đăng nhập:{' '}
              <strong className="text-[#222423]">{username}</strong>
              {offlineDemo ? ' (Cục bộ)' : ''}
            </p>
          </div>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3.5 rounded-[8px] bg-[#B83B2B]/10 border border-[#B83B2B]/32 text-[#9A2E20] text-[13.5px]"
          >
            {formError}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="sec-current-pw" className={ADMIN_LABEL_CLASS}>
              Mật khẩu hiện tại
            </label>
            <div className="relative">
              <input
                id="sec-current-pw"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Nhập mật khẩu đang dùng"
                className={`${ADMIN_INPUT_CLASS} pr-11`}
                disabled={saving}
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                aria-label={showCurrent ? 'Ẩn mật khẩu hiện tại' : 'Hiện mật khẩu hiện tại'}
                className="absolute right-0 top-0 w-11 h-11 flex items-center justify-center text-[#6E716D] hover:text-[#222423] bg-transparent border-0 cursor-pointer"
              >
                {showCurrent ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="sec-new-pw" className={ADMIN_LABEL_CLASS}>
              Mật khẩu mới (tối thiểu 8 ký tự)
            </label>
            <div className="relative">
              <input
                id="sec-new-pw"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Nhập mật khẩu mới"
                className={`${ADMIN_INPUT_CLASS} pr-11`}
                disabled={saving}
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                aria-label={showNew ? 'Ẩn mật khẩu mới' : 'Hiện mật khẩu mới'}
                className="absolute right-0 top-0 w-11 h-11 flex items-center justify-center text-[#6E716D] hover:text-[#222423] bg-transparent border-0 cursor-pointer"
              >
                {showNew ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="sec-confirm-pw" className={ADMIN_LABEL_CLASS}>
              Nhập lại mật khẩu mới
            </label>
            <input
              id="sec-confirm-pw"
              type={showNew ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Xác nhận lại mật khẩu mới"
              className={ADMIN_INPUT_CLASS}
              disabled={saving}
            />
            {newPassword.length > 0 && (
              <p
                className={`m-0 mt-1.5 text-[12px] font-medium ${
                  newPassword.length < 8
                    ? 'text-[#9A2E20]'
                    : confirmPassword.length > 0 && confirmPassword !== newPassword
                      ? 'text-[#9A2E20]'
                      : confirmPassword === newPassword
                        ? 'text-[#283E30]'
                        : 'text-[#6E716D]'
                }`}
              >
                {newPassword.length < 8
                  ? `Cần thêm ${8 - newPassword.length} ký tự nữa (tối thiểu 8 ký tự)`
                  : confirmPassword.length === 0
                    ? '✓ Độ dài hợp lệ — vui lòng nhập lại mật khẩu xác nhận'
                    : confirmPassword === newPassword
                      ? '✓ Mật khẩu xác nhận khớp hoàn toàn'
                      : 'Mật khẩu xác nhận chưa khớp'}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="btn-step w-full h-11 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[14px] font-semibold border-0 cursor-pointer shadow-xs"
          >
            {saving ? 'Đang cập nhật mật khẩu...' : 'Cập nhật mật khẩu mới'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#222423]/8 flex flex-col min-[400px]:flex-row min-[400px]:items-center justify-between gap-3">
          <p className="m-0 text-[12.5px] text-[#6E716D]">
            Đăng xuất khỏi thiết bị này
          </p>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="h-9 px-3.5 rounded-[7px] border border-[#B83B2B]/30 bg-[#B83B2B]/6 hover:bg-[#B83B2B]/14 text-[#9A2E20] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Đăng xuất ngay</span>
          </button>
        </div>
      </div>
    </div>
  );
}
