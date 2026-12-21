import {
  Calendar,
  Clock,
  ExternalLink,
  ImagePlus,
  MapPin,
  MessageCircle,
  Phone,
  RotateCcw,
  Save,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { TetHeaderDecorSvg } from '../components/Tet2027Theme';
import { adminSaveSettings, adminUploadImage } from '../services/api';
import type { SiteSettings } from '../types/shop';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  buildFacebookMessengerUrl,
  extractFacebookIdentifier,
  prepareAndResizeImage,
  validateImageFile,
} from './adminUtils';

interface BrandAndContactTabProps {
  showToast: (message: string, tone?: 'success' | 'error') => void;
}

type BrandFields = Pick<
  SiteSettings,
  | 'brandName'
  | 'brandSubtitle'
  | 'logoUrl'
  | 'district'
  | 'hours'
  | 'closedDays'
  | 'hotline'
  | 'zaloPhone'
  | 'fbPageId'
>;

function extractBrandFields(s: SiteSettings): BrandFields {
  return {
    brandName: s.brandName,
    brandSubtitle: s.brandSubtitle,
    logoUrl: s.logoUrl,
    district: s.district,
    hours: s.hours,
    closedDays: s.closedDays,
    hotline: s.hotline,
    zaloPhone: s.zaloPhone,
    fbPageId: s.fbPageId,
  };
}

export function BrandAndContactTab({ showToast }: BrandAndContactTabProps) {
  const { settings, updateLocalSettings } = useSiteSettings();
  const [form, setForm] = useState<BrandFields>(() => extractBrandFields(settings));
  const [showManualLogoUrl, setShowManualLogoUrl] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [saving, setSaving] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setForm(extractBrandFields(settings));
  }, [settings]);

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }

    setUploadingLogo(true);
    try {
      const optimizedLogo = await prepareAndResizeImage(file, {
        targetWidth: 256,
        targetHeight: 256,
        mode: 'contain',
        preserveAlpha: true,
      });
      const { url } = await adminUploadImage(optimizedLogo);
      setForm((prev) => ({ ...prev, logoUrl: url }));
      showToast('Đã tự căn vuông 256×256 px & tải Logo lên. Nhấn "Lưu" để áp dụng ✓', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể tải ảnh Logo lên.',
        'error',
      );
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form.brandName.trim()) {
      showToast('Tên thương hiệu / tiệm không được để trống.', 'error');
      return;
    }

    const sanitizedZalo = form.zaloPhone.replace(/\D/g, '');
    const cleanedFbId = extractFacebookIdentifier(form.fbPageId);
    const nextSettings: SiteSettings = {
      ...settings,
      brandName: form.brandName.trim(),
      brandSubtitle: form.brandSubtitle.trim(),
      logoUrl: form.logoUrl.trim(),
      district: form.district.trim(),
      hours: form.hours.trim(),
      closedDays: form.closedDays.trim(),
      hotline: form.hotline.trim(),
      zaloPhone: sanitizedZalo || form.hotline.replace(/\D/g, ''),
      fbPageId: cleanedFbId,
    };

    setSaving(true);
    try {
      const saved = await adminSaveSettings(nextSettings);
      updateLocalSettings(saved);
      showToast('Đã lưu thay đổi ✓', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể lưu thông tin thương hiệu.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const cleanZalo = form.zaloPhone.replace(/\D/g, '');
  const isDirty =
    JSON.stringify(form) !== JSON.stringify(extractBrandFields(settings));

  return (
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start min-w-0"
    >
      {/* Cột trái (7/12): Trình biên tập Thương hiệu, Logo & Liên hệ */}
      <div className="xl:col-span-7 space-y-6 min-w-0">
        {/* Thẻ 1: Nhận diện thương hiệu & Logo */}
        <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-7 border border-[#222423]/8 shadow-2xs space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[9px] bg-[#283E30]/10 text-[#283E30] flex items-center justify-center shrink-0">
              <Store className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <h2 className="m-0 font-serif text-[20px] sm:text-[22px] text-[#222423] leading-tight">
                Nhận diện Thương hiệu &amp; Logo
              </h2>
            </div>
          </div>

          <div className="p-4 rounded-[10px] bg-[#FAF9F6] border border-[#222423]/10 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={logoInputRef}
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleLogoUpload}
                className="hidden"
              />
              <button
                type="button"
                disabled={uploadingLogo}
                onClick={() => logoInputRef.current?.click()}
                className="btn-step h-9.5 px-4 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[13px] font-semibold inline-flex items-center gap-1.5 border-0 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 shrink-0" />
                <span>{uploadingLogo ? 'Đang tải Logo...' : 'Tải ảnh Logo từ máy'}</span>
              </button>

              {form.logoUrl.trim() !== '' && (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, logoUrl: '' }))}
                  className="h-9.5 px-3.5 rounded-[8px] border border-[#222423]/16 bg-[#FFFFFF] hover:bg-[#EFECE4] text-[#222423] text-[13px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>Dùng biểu tượng mặc định</span>
                </button>
              )}
            </div>

            {/* Hướng dẫn kích thước ảnh Logo chuẩn lên web */}
            <div className="p-3 rounded-[8px] bg-[#FFFFFF] border border-[#283E30]/18 text-[12px] leading-[1.55] text-[#4A4D4A] space-y-1">
              <p className="m-0 font-semibold text-[#283E30]">
                Kích thước ảnh Logo chuẩn khi đưa lên web:
              </p>
              <ul className="m-0 pl-4 space-y-0.5">
                <li>
                  <strong className="text-[#222423]">Kích thước khuyên dùng:</strong>{' '}
                  <code className="font-semibold text-[#283E30]">256 × 256 px</code> hoặc{' '}
                  <code className="font-semibold text-[#283E30]">512 × 512 px</code> (tỷ lệ vuông{' '}
                  <strong className="text-[#222423]">1:1</strong>).
                </li>
                <li>
                  <strong className="text-[#222423]">Hiển thị trên web:</strong> Góc trái thanh đầu trang (cỡ{' '}
                  <code className="text-[#222423]">40 × 40 px</code> trên máy tính,{' '}
                  <code className="text-[#222423]">36 × 36 px</code> trên điện thoại).
                </li>
                <li>
                  <strong className="text-[#222423]">Định dạng &amp; Lưu ý:</strong> Ưu tiên ảnh{' '}
                  <strong className="text-[#222423]">PNG nền trong suốt</strong> (hoặc WebP/JPG ≤ 5MB), cắt sát viền vuông để hình không bị nhỏ.
                </li>
              </ul>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowManualLogoUrl((prev) => !prev)}
                className="text-[12px] text-[#6E716D] hover:text-[#283E30] underline bg-transparent border-0 p-0 cursor-pointer"
              >
                {showManualLogoUrl
                  ? 'Ẩn ô dán link ảnh Logo'
                  : 'Hoặc dán link ảnh Logo có sẵn (nâng cao)'}
              </button>

              {showManualLogoUrl && (
                <div className="mt-1.5">
                  <input
                    id="brand-logo-url"
                    type="text"
                    aria-label="Đường dẫn ảnh Logo"
                    value={form.logoUrl}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, logoUrl: e.target.value }))
                    }
                    placeholder="/uploads/logo.png"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="brand-name" className={ADMIN_LABEL_CLASS}>
                Tên tiệm / Thương hiệu <span className="text-[#B83B2B]">*</span>
              </label>
              <input
                id="brand-name"
                type="text"
                required
                value={form.brandName}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, brandName: e.target.value }))
                }
                placeholder="VD: Ước Lễ Gia Truyền"
                className={ADMIN_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="brand-subtitle" className={ADMIN_LABEL_CLASS}>
                Dòng phụ đề dưới tên tiệm
              </label>
              <input
                id="brand-subtitle"
                type="text"
                value={form.brandSubtitle}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, brandSubtitle: e.target.value }))
                }
                placeholder="VD: Giò Chả & Nem Tươi Trong Ngày"
                className={ADMIN_INPUT_CLASS}
              />
            </div>
          </div>
        </div>

        {/* Thẻ 2: Địa chỉ, Giờ mở bếp & Kênh chốt đơn */}
        <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-7 border border-[#222423]/8 shadow-2xs space-y-5">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-[9px] bg-[#D99B26]/16 text-[#9A6810] flex items-center justify-center shrink-0">
              <MessageCircle className="w-5 h-5" strokeWidth={1.85} />
            </div>
            <div className="min-w-0">
              <h3 className="m-0 font-serif text-[20px] sm:text-[22px] text-[#222423] leading-tight">
                Địa chỉ bếp &amp; Kênh chốt đơn Zalo / FB
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="brand-district" className={ADMIN_LABEL_CLASS}>
                Địa chỉ bếp / Cửa hàng
              </label>
              <input
                id="brand-district"
                type="text"
                value={form.district}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, district: e.target.value }))
                }
                placeholder="VD: Phố Huế, Quận Hai Bà Trưng, Hà Nội"
                className={ADMIN_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="brand-hours" className={ADMIN_LABEL_CLASS}>
                Giờ mở bếp &amp; Khung giờ mẻ mới
              </label>
              <input
                id="brand-hours"
                type="text"
                value={form.hours}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, hours: e.target.value }))
                }
                placeholder="VD: 05:30 – 20:00 mỗi ngày"
                className={ADMIN_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="brand-closed-days" className={ADMIN_LABEL_CLASS}>
                Ngày nghỉ định kỳ
              </label>
              <input
                id="brand-closed-days"
                type="text"
                value={form.closedDays}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, closedDays: e.target.value }))
                }
                placeholder="VD: Mở cửa cả tuần"
                className={ADMIN_INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="brand-hotline" className={ADMIN_LABEL_CLASS}>
                Số điện thoại Hotline gọi nhanh
              </label>
              <input
                id="brand-hotline"
                type="tel"
                value={form.hotline}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, hotline: e.target.value }))
                }
                placeholder="VD: 0909123456"
                className={`${ADMIN_INPUT_CLASS} price-num`}
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label
                  htmlFor="brand-zalo"
                  className="text-[12.5px] font-semibold text-[#222423]/90"
                >
                  Số điện thoại Zalo nhận đơn
                </label>
                {form.hotline.trim() && form.zaloPhone !== form.hotline && (
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, zaloPhone: prev.hotline }))
                    }
                    className="text-[11.5px] font-semibold text-[#283E30] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                  >
                    Giống số Hotline
                  </button>
                )}
              </div>
              <input
                id="brand-zalo"
                type="tel"
                value={form.zaloPhone}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, zaloPhone: e.target.value }))
                }
                placeholder="VD: 0909123456"
                className={`${ADMIN_INPUT_CLASS} price-num`}
              />
              {cleanZalo && (
                <a
                  href={`https://zalo.me/${cleanZalo}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-[#283E30] hover:underline"
                >
                  <span>Bấm thử mở Zalo ({cleanZalo})</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="brand-fb" className={ADMIN_LABEL_CLASS}>
                Link trang Facebook hoặc tên Fanpage nhận tin nhắn
              </label>
              <input
                id="brand-fb"
                type="text"
                value={form.fbPageId}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, fbPageId: e.target.value }))
                }
                onBlur={() =>
                  setForm((prev) => ({
                    ...prev,
                    fbPageId: extractFacebookIdentifier(prev.fbPageId),
                  }))
                }
                placeholder="Dán nguyên link Facebook của quán (VD: https://facebook.com/giochauocle.official)"
                className={ADMIN_INPUT_CLASS}
              />
              {extractFacebookIdentifier(form.fbPageId) && (
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[12px]">
                  <span className="text-[#6E716D]">
                    Mã trang tự nhận diện:{' '}
                    <code className="font-semibold text-[#222423]">
                      {extractFacebookIdentifier(form.fbPageId)}
                    </code>
                  </span>
                  <a
                    href={buildFacebookMessengerUrl(form.fbPageId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-[#283E30] hover:underline"
                  >
                    <span>Bấm thử mở Messenger</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Thanh Lưu nổi bật */}
        <div className="bg-[#FFFFFF] rounded-[12px] p-4 sm:p-5 border border-[#222423]/10 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="m-0 text-[13px] font-medium text-[#222423] flex items-center gap-2">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  isDirty ? 'bg-[#D99B26]' : 'bg-emerald-600'
                }`}
              />
              <span>
                {isDirty
                  ? 'Có thay đổi chưa lưu — nhấn Lưu để cập nhật lên trang khách'
                  : 'Đã đồng bộ với trang cửa hàng'}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {isDirty && (
              <button
                type="button"
                disabled={saving}
                onClick={() => setForm(extractBrandFields(settings))}
                className="h-11 px-3.5 rounded-[8px] border border-[#222423]/16 bg-[#FAF9F6] hover:bg-[#EFECE4] text-[#222423] text-[13px] font-medium cursor-pointer"
              >
                Hoàn tác
              </button>
            )}
            <button
              type="submit"
              disabled={saving || uploadingLogo}
              className="btn-step flex-1 sm:flex-initial h-11 px-6 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[14px] font-semibold inline-flex items-center justify-center gap-2 border-0 cursor-pointer shadow-xs"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{saving ? 'Đang lưu...' : 'Lưu thông tin thương hiệu'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Cột phải (5/12): Mô phỏng Trực tiếp Giao diện Khách hàng (Sticky Live Preview) */}
      <div className="xl:col-span-5 xl:sticky xl:top-24 space-y-5 min-w-0">
        {/* Mô phỏng Thanh Header cửa hàng (đồng bộ giao diện Tết 2027 / Bản cũ) */}
        <div className="bg-[#FFFFFF] rounded-[12px] p-5 border border-[#222423]/8 shadow-2xs space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
              ✦ Xem trước Thanh Đầu Trang
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                settings.tetThemeEnabled
                  ? 'bg-[#9E1B1B]/12 text-[#9E1B1B]'
                  : 'bg-[#283E30]/10 text-[#283E30]'
              }`}
            >
              {settings.tetThemeEnabled ? 'Chủ đề Tết 2027' : 'Bản thường'}
            </span>
          </div>

          <div
            className={`relative overflow-hidden rounded-[9px] p-3.5 flex items-center justify-between gap-3 ${
              settings.tetThemeEnabled
                ? 'bg-gradient-to-r from-[#7B1111] via-[#9E1B1B] to-[#7B1111] border-b-2 border-[#E5B84B]/80'
                : 'bg-[#F7F5F0] border border-[#222423]/12'
            }`}
          >
            {settings.tetThemeEnabled && <TetHeaderDecorSvg />}
            <div className="relative z-10 flex items-center gap-2.5 min-w-0">
              {form.logoUrl.trim() ? (
                <img
                  src={form.logoUrl}
                  alt={form.brandName || 'Logo tiệm'}
                  className={`w-9 h-9 object-contain shrink-0 ${
                    settings.tetThemeEnabled
                      ? 'rounded-full bg-[#FFF9EC] p-0.5 ring-2 ring-[#F4CE6A]/85'
                      : 'rounded-[4px] bg-[#FFFFFF] border border-[#222423]/8'
                  }`}
                />
              ) : (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 48 40"
                  className={`w-9 h-8 shrink-0 ${
                    settings.tetThemeEnabled ? 'text-[#F4CE6A]' : 'text-[#283E30]'
                  }`}
                  fill="none"
                >
                  <ellipse
                    cx="22"
                    cy="24"
                    rx="17"
                    ry="10"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    fill={settings.tetThemeEnabled ? '#7B1111' : '#EFECE4'}
                  />
                  <path
                    d="M14 14.8C13 20 13 28 14 33.2M22 14C21.5 20 21.5 28 22 34M30 14.8C31 20 31 28 30 33.2"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                  <path
                    d="M27 13L34 6M31 14L39 9"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                  <circle cx="10" cy="24" r="2.2" fill="#F4CE6A" />
                </svg>
              )}

              <div className="min-w-0 leading-tight">
                <p
                  className={`m-0 font-serif text-[16.5px] font-semibold truncate ${
                    settings.tetThemeEnabled ? 'text-[#FFF9EC]' : 'text-[#222423]'
                  }`}
                >
                  {form.brandName.trim() || 'Tên thương hiệu'}
                </p>
                <p
                  className={`m-0 mt-0.5 text-[9.5px] uppercase tracking-[0.12em] font-semibold truncate ${
                    settings.tetThemeEnabled ? 'text-[#F4CE6A]' : 'text-[#6E716D]'
                  }`}
                >
                  {form.brandSubtitle.trim() || 'PHỤ ĐỀ THƯƠNG HIỆU'}
                </p>
              </div>
            </div>

            <span
              className={`relative z-10 h-8 px-2.5 rounded-[4px] text-[11.5px] font-semibold inline-flex items-center gap-1.5 shrink-0 ${
                settings.tetThemeEnabled
                  ? 'bg-[#F4CE6A] text-[#7B1111] border border-[#FFF4D2]/70'
                  : 'bg-[#283E30] text-[#FAF7F2] font-medium'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Giỏ</span>
            </span>
          </div>
        </div>

        {/* Mô phỏng Thẻ Liên hệ & Đường dẫn Zalo / Messenger */}
        <div
          className={`text-[#FAF7F2] rounded-[12px] p-5 sm:p-6 border shadow-sm space-y-4 ${
            settings.tetThemeEnabled
              ? 'bg-gradient-to-b from-[#7B1111] to-[#580B0B] border-[#E5B84B]/60'
              : 'bg-[#18221D] border-[#283E30]'
          }`}
        >
          <div>
            <p className="m-0 text-[11px] uppercase tracking-[0.15em] font-semibold text-[#D99B26]">
              ✦ Thẻ Liên Hệ &amp; Chốt Đơn Trực Tiếp
            </p>
            <h4 className="m-0 mt-1 font-serif text-[20px] text-[#FAF7F2]">
              {form.brandName.trim() || 'Bếp Gia Truyền'}
            </h4>
          </div>

          <div className="space-y-2.5 text-[13px] text-[#FAF7F2]/82">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 mt-0.5 text-[#D99B26] shrink-0" />
              <span className="min-w-0 break-words">
                {form.district.trim() || 'Chưa nhập địa chỉ cửa hàng'}
              </span>
            </div>

            <div className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 mt-0.5 text-[#D99B26] shrink-0" />
              <span className="min-w-0 break-words">
                {form.hours.trim() || 'Chưa nhập khung giờ mở bếp'}
              </span>
            </div>

            <div className="flex items-start gap-2.5">
              <Calendar className="w-4 h-4 mt-0.5 text-[#D99B26] shrink-0" />
              <span className="min-w-0 break-words">
                {form.closedDays.trim() || 'Mở cửa cả tuần'}
              </span>
            </div>

            <div className="flex items-start gap-2.5">
              <Phone className="w-4 h-4 mt-0.5 text-[#D99B26] shrink-0" />
              <span className="price-num font-semibold text-[#FFFFFF]">
                {form.hotline.trim() || '0962835015'}
              </span>
            </div>
          </div>

          <div className="pt-3 border-t border-[#FFFFFF]/12 space-y-2">
            <div className="px-3 py-2 rounded-[7px] bg-[#FFFFFF]/8 border border-[#FFFFFF]/12 text-[12px] flex items-center justify-between gap-2">
              <span className="text-[#FAF7F2]/70 shrink-0">Kênh Zalo:</span>
              <span className="font-mono text-[#D99B26] truncate">
                zalo.me/{cleanZalo || '...'}
              </span>
            </div>

            <div className="px-3 py-2 rounded-[7px] bg-[#FFFFFF]/8 border border-[#FFFFFF]/12 text-[12px] flex items-center justify-between gap-2">
              <span className="text-[#FAF7F2]/70 shrink-0">Messenger:</span>
              <span className="font-mono text-[#D99B26] truncate">
                {extractFacebookIdentifier(form.fbPageId)
                  ? buildFacebookMessengerUrl(form.fbPageId).replace(
                      /^https?:\/\/(www\.)?/,
                      '',
                    )
                  : '...'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Thanh Lưu ghim nổi dưới đáy màn hình khi chủ quán vừa sửa thông tin */}
      {isDirty && (
        <div className="fixed bottom-3 left-3 right-3 lg:left-[296px] lg:right-8 z-40 bg-[#18221D] text-[#FAF7F2] rounded-[12px] p-3.5 sm:px-5 border border-[#D99B26]/50 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D99B26] animate-pulse shrink-0" />
            <span className="text-[13.5px] font-medium truncate">
              Bạn vừa sửa thông tin thương hiệu — Bấm Lưu để áp dụng lên web
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => setForm(extractBrandFields(settings))}
              className="h-10 px-3.5 rounded-[8px] border border-[#FFFFFF]/20 bg-transparent hover:bg-[#FFFFFF]/10 text-[#FAF7F2] text-[13px] font-medium cursor-pointer"
            >
              Hoàn tác
            </button>
            <button
              type="submit"
              disabled={saving || uploadingLogo}
              className="btn-step flex-1 sm:flex-initial h-10 px-5 rounded-[8px] bg-[#D99B26] hover:bg-[#C3881B] disabled:opacity-60 text-[#18221D] text-[13.5px] font-bold inline-flex items-center justify-center gap-1.5 border-0 cursor-pointer"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>{saving ? 'Đang lưu...' : 'Lưu thay đổi ngay'}</span>
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
