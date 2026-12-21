import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ImagePlus,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  TetBanhChungSealIcon,
  TetBlossomBranchSvg,
} from '../components/Tet2027Theme';
import { adminSaveSettings, adminUploadImage } from '../services/api';
import type { HeroSlideConfig, SiteSettings, StatItemConfig } from '../types/shop';
import {
  ADMIN_INPUT_CLASS,
  ADMIN_LABEL_CLASS,
  ADMIN_TEXTAREA_CLASS,
  prepareAndResizeImage,
  validateImageFile,
} from './adminUtils';

interface BannersAndStoryTabProps {
  showToast: (message: string, tone?: 'success' | 'error') => void;
}

type BannerStoryFields = Pick<
  SiteSettings,
  | 'sealText'
  | 'heroSlides'
  | 'stats'
  | 'aboutTitleLine1'
  | 'aboutTitleLine2'
  | 'aboutLead1'
  | 'aboutLead2'
  | 'aboutBullets'
  | 'aboutImageUrl'
>;

const DEFAULT_FOUR_STATS: StatItemConfig[] = [
  { target: 18, suffix: ' năm', caption: 'Giữ nghề giò chả gia truyền' },
  { target: 8, suffix: ' món', caption: 'Làm tươi & cuốn mới mỗi ngày' },
  { target: 4, suffix: ' giờ sáng', caption: 'Tuyển thịt nạc đùi còn ấm dẻo' },
  { target: 100, suffix: '%', caption: 'Không hàn the · bán trong ngày' },
];

const STAT_ICONS = [Calendar, Sparkles, Clock, CheckCircle2] as const;

function normalizeStats(stats: StatItemConfig[]): StatItemConfig[] {
  const result: StatItemConfig[] = [];
  for (let i = 0; i < 4; i += 1) {
    const item = stats[i] ?? DEFAULT_FOUR_STATS[i];
    result.push({
      target: Number(item.target) || 0,
      suffix: item.suffix ?? '',
      caption: item.caption ?? '',
    });
  }
  return result;
}

function extractBannerStoryFields(s: SiteSettings): BannerStoryFields {
  return {
    sealText: s.sealText,
    heroSlides:
      s.heroSlides.length > 0
        ? s.heroSlides.map((slide) => ({ ...slide }))
        : [
            {
              id: 'slide-1',
              eyebrow: 'Bếp giò chả & nem tươi làm sớm mỗi sáng',
              titleLine1: 'Chỉ giao giò chả',
              titleLine2: 'làm mới trong ngày',
              lead: 'Thịt nạc đùi mổ ấm lúc 4 giờ sáng giã cùng nước mắm cốt cá cơm, gói hai lớp lá chuối hột.',
              image: '/images/products/hero-mam-gio-cha.jpg',
              imageAlt: 'Mâm giò lụa lá chuối truyền thống',
            },
          ],
    stats: normalizeStats(s.stats),
    aboutTitleLine1: s.aboutTitleLine1,
    aboutTitleLine2: s.aboutTitleLine2,
    aboutLead1: s.aboutLead1,
    aboutLead2: s.aboutLead2,
    aboutBullets: s.aboutBullets.length > 0 ? [...s.aboutBullets] : [''],
    aboutImageUrl: s.aboutImageUrl,
  };
}

export function BannersAndStoryTab({ showToast }: BannersAndStoryTabProps) {
  const { settings, updateLocalSettings } = useSiteSettings();
  const [form, setForm] = useState<BannerStoryFields>(() =>
    extractBannerStoryFields(settings),
  );
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [showManualSlideUrl, setShowManualSlideUrl] = useState(false);
  const [showManualAboutUrl, setShowManualAboutUrl] = useState(false);
  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(extractBannerStoryFields(settings));
  }, [settings]);

  const safeSlideIdx = Math.min(
    activeSlideIdx,
    Math.max(0, form.heroSlides.length - 1),
  );
  const currentSlide = form.heroSlides[safeSlideIdx] ?? form.heroSlides[0];

  const updateSlide = (index: number, patch: Partial<HeroSlideConfig>) => {
    setForm((prev) => ({
      ...prev,
      heroSlides: prev.heroSlides.map((s, idx) =>
        idx === index ? { ...s, ...patch } : s,
      ),
    }));
  };

  const handleAddSlide = () => {
    const newSlide: HeroSlideConfig = {
      id: `slide-${Date.now()}`,
      eyebrow: 'Mẻ giò chả & nem tươi làm mới mỗi ngày',
      titleLine1: 'Tiêu đề dòng 1',
      titleLine2: 'tiêu đề dòng 2',
      lead: 'Mô tả ngắn giới thiệu điểm đặc sắc của mẻ hàng trong ngày.',
      image: '/images/products/hero-mam-gio-cha.jpg',
      imageAlt: 'Ảnh bìa giới thiệu món đặc sản của bếp',
    };
    const nextIndex = form.heroSlides.length;
    setForm((prev) => ({
      ...prev,
      heroSlides: [...prev.heroSlides, newSlide],
    }));
    setActiveSlideIdx(nextIndex);
  };

  const handleRemoveSlide = (index: number) => {
    if (form.heroSlides.length <= 1) {
      showToast('Cần giữ tối thiểu 1 slide ảnh bìa đầu trang.', 'error');
      return;
    }
    setForm((prev) => ({
      ...prev,
      heroSlides: prev.heroSlides.filter((_, idx) => idx !== index),
    }));
    setActiveSlideIdx((prev) => Math.max(0, Math.min(prev, form.heroSlides.length - 2)));
  };

  const handleMoveSlide = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= form.heroSlides.length) return;
    setForm((prev) => {
      const next = [...prev.heroSlides];
      const temp = next[index];
      next[index] = next[targetIdx];
      next[targetIdx] = temp;
      return { ...prev, heroSlides: next };
    });
    setActiveSlideIdx(targetIdx);
  };

  const handleSlideImageUpload = async (
    index: number,
    e: ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }

    const key = `slide-${index}`;
    setUploadingTarget(key);
    try {
      const optimizedBanner = await prepareAndResizeImage(file, {
        targetWidth: 1920,
        targetHeight: 1080,
        mode: 'cover',
      });
      const { url } = await adminUploadImage(optimizedBanner);
      updateSlide(index, { image: url });
      showToast(
        `Đã tự căn khung 1920×1080 px & tải ảnh cho Slide #${index + 1}. Nhấn Lưu để áp dụng ✓`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể tải ảnh bìa lên.',
        'error',
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  const handleAboutImageUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      showToast(validationError, 'error');
      return;
    }

    setUploadingTarget('about');
    try {
      const optimizedAbout = await prepareAndResizeImage(file, {
        targetWidth: 1200,
        targetHeight: 900,
        mode: 'cover',
      });
      const { url } = await adminUploadImage(optimizedAbout);
      setForm((prev) => ({ ...prev, aboutImageUrl: url }));
      showToast('Đã tự căn khung 1200×900 px & tải ảnh Chuyện bếp. Nhấn Lưu để áp dụng ✓', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Không thể tải ảnh Chuyện bếp.',
        'error',
      );
    } finally {
      setUploadingTarget(null);
    }
  };

  const updateStat = (index: number, patch: Partial<StatItemConfig>) => {
    setForm((prev) => ({
      ...prev,
      stats: prev.stats.map((st, idx) => (idx === index ? { ...st, ...patch } : st)),
    }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (form.heroSlides.length === 0) {
      showToast('Vui lòng giữ ít nhất 1 slide ảnh bìa.', 'error');
      return;
    }

    const cleanedSlides = form.heroSlides.map((s, idx) => ({
      id: s.id.trim() || `slide-${idx + 1}`,
      eyebrow: s.eyebrow.trim(),
      titleLine1: s.titleLine1.trim() || 'Món ngon làm mới',
      titleLine2: s.titleLine2.trim(),
      lead: s.lead.trim(),
      image: s.image.trim() || '/images/products/hero-mam-gio-cha.jpg',
      imageAlt: s.imageAlt.trim() || s.titleLine1.trim() || 'Ảnh bìa bếp',
    }));

    const cleanedBullets = form.aboutBullets
      .map((b) => b.trim())
      .filter((b) => b.length > 0);

    const nextSettings: SiteSettings = {
      ...settings,
      sealText: form.sealText.trim() || 'LÀM TƯƠI MỖI SÁNG · GÓI LÁ CHUỐI ·',
      heroSlides: cleanedSlides,
      stats: form.stats.map((st) => ({
        target: Math.max(0, Number(st.target) || 0),
        suffix: st.suffix,
        caption: st.caption.trim(),
      })),
      aboutTitleLine1: form.aboutTitleLine1.trim(),
      aboutTitleLine2: form.aboutTitleLine2.trim(),
      aboutLead1: form.aboutLead1.trim(),
      aboutLead2: form.aboutLead2.trim(),
      aboutBullets:
        cleanedBullets.length > 0
          ? cleanedBullets
          : ['Không hàn the · không phụ gia tạo giòn · không bột pha'],
      aboutImageUrl:
        form.aboutImageUrl.trim() || '/images/products/gio-lua-la-chuoi.jpg',
    };

    setSaving(true);
    try {
      const saved = await adminSaveSettings(nextSettings);
      updateLocalSettings(saved);
      showToast('Đã lưu thay đổi ✓', 'success');
    } catch (err) {
      showToast(
        err instanceof Error
          ? err.message
          : 'Không thể lưu cấu hình Banner & Chuyện bếp.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const isUploadingCurrentSlide = uploadingTarget === `slide-${safeSlideIdx}`;
  const isDirty =
    JSON.stringify(form) !== JSON.stringify(extractBannerStoryFields(settings));

  return (
    <form onSubmit={handleSubmit} className="space-y-6 min-w-0">
      {/* Khối 1: Studio Slide Ảnh bìa 16:9 Trực tiếp */}
      <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-7 border border-[#222423]/8 shadow-2xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#222423]/8">
          <div>
            <p className="m-0 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
              STUDIO ẢNH BÌA ĐẦU TRANG
            </p>
            <h2 className="m-0 mt-0.5 font-serif text-[21px] sm:text-[24px] text-[#222423]">
              Thiết kế Slide Banner &amp; Con dấu xoay
            </h2>
          </div>

          {/* Thanh chọn Slide (#1, #2... + Thêm Slide mới) */}
          <div className="w-full sm:w-auto min-w-0 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <div className="flex items-center gap-1.5 min-w-max">
              {form.heroSlides.map((s, idx) => {
                const isSelected = idx === safeSlideIdx;
                return (
                  <button
                    key={s.id || idx}
                    type="button"
                    onClick={() => setActiveSlideIdx(idx)}
                    className={`h-9 px-3.5 rounded-[8px] text-[13px] font-semibold border cursor-pointer transition-all ${
                      isSelected
                        ? 'bg-[#283E30] border-[#283E30] text-[#FFFFFF] shadow-2xs'
                        : 'bg-[#FAF9F6] border-[#222423]/14 text-[#4A4D4A] hover:text-[#222423] hover:bg-[#EFECE4]'
                    }`}
                  >
                    Slide #{idx + 1}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleAddSlide}
                className="h-9 px-3.5 rounded-[8px] border border-dashed border-[#283E30]/45 bg-[#283E30]/6 hover:bg-[#283E30]/12 text-[#283E30] text-[13px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>Thêm Slide mới</span>
              </button>
            </div>
          </div>
        </div>

        {/* Bố cục 2 cột cho Slide đang chọn: Sân khấu 16:9 Trái + Ô nhập Phải */}
        {currentSlide && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            {/* Trái (6/12): Sân khấu mô phỏng Hero 16:9 trực tiếp */}
            <div className="xl:col-span-6 space-y-3.5 min-w-0">
              <div className="relative aspect-[16/9] w-full rounded-[10px] overflow-hidden bg-[#1D201E] border border-[#222423]/15 shadow-md">
                <img
                  src={currentSlide.image}
                  alt={currentSlide.imageAlt || `Slide ${safeSlideIdx + 1}`}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div
                  aria-hidden="true"
                  className="absolute inset-0 bg-gradient-to-r from-[#171A18]/90 via-[#171A18]/62 to-[#171A18]/22"
                />

                {/* Nội dung mô phỏng trực tiếp */}
                <div className="relative z-10 h-full p-4 sm:p-6 flex flex-col justify-center max-w-[78%] text-[#FFFFFF]">
                  <p className="m-0 mb-1.5 flex items-center gap-1.5 text-[10px] sm:text-[11px] font-medium text-[#FFFFFF]/85 truncate">
                    <span className="text-[#D99B26]">✦</span>
                    <span className="truncate">
                      {currentSlide.eyebrow || 'Dòng mở đầu'}
                    </span>
                  </p>

                  <p className="m-0 font-serif text-[18px] sm:text-[24px] leading-[1.15] font-medium text-[#FFFFFF] line-clamp-2">
                    <span className="block">
                      {currentSlide.titleLine1 || 'Tiêu đề dòng 1'}
                    </span>
                    <span className="block">
                      {currentSlide.titleLine2 || 'tiêu đề dòng 2'}
                    </span>
                  </p>

                  <p className="hidden min-[420px]:block m-0 mt-2 text-[11px] leading-[1.5] text-[#FFFFFF]/82 line-clamp-2">
                    {currentSlide.lead}
                  </p>

                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-[3px] text-[10px] font-medium ${
                        settings.tetThemeEnabled
                          ? 'bg-[#9E1B1B] border border-[#E5B84B]/65 text-[#FFF9EC]'
                          : 'bg-[#283E30] text-[#FFFFFF]'
                      }`}
                    >
                      Xem món nổi bật
                    </span>
                    <span
                      className={`px-2.5 py-1 rounded-[3px] border text-[10px] font-medium ${
                        settings.tetThemeEnabled
                          ? 'bg-[#5E1212]/80 border-[#E5B84B]/50 text-[#FFF9EC]'
                          : 'bg-[#181B19]/75 border-[#FFFFFF]/65 text-[#FFFFFF]'
                      }`}
                    >
                      Xem giờ ra lò
                    </span>
                  </div>
                </div>

                {/* Con dấu mộc tròn xoay góc phải dưới (tự đồng bộ bản Tết / bản thường) */}
                <div
                  aria-hidden="true"
                  className={`absolute right-3 bottom-3 sm:right-5 sm:bottom-4 z-10 w-16 h-16 sm:w-20 sm:h-20 rounded-full flex items-center justify-center shadow-md ${
                    settings.tetThemeEnabled
                      ? 'bg-[#8E1515]/90 border-2 border-[#E5B84B]'
                      : 'bg-[#181B19]/75 border border-[#FFFFFF]/35'
                  }`}
                >
                  <svg viewBox="0 0 120 120" className="w-14 h-14 sm:w-18 sm:h-18 seal-spin">
                    <defs>
                      <path
                        id="adminBannerPreviewSeal"
                        d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
                      />
                    </defs>
                    <text
                      fill={settings.tetThemeEnabled ? '#F7D57E' : '#FFFFFF'}
                      fontSize="8.3"
                      fontWeight="600"
                      letterSpacing="2.1px"
                    >
                      <textPath href="#adminBannerPreviewSeal" startOffset="0%">
                        {settings.tetThemeEnabled
                          ? 'XUÂN ĐINH MÙI 2027 · GIÒ LỄ BUỘC LẠT ĐỎ · '
                          : form.sealText || 'LÀM TƯƠI MỖI SÁNG · GÓI LÁ CHUỐI ·'}
                      </textPath>
                    </text>
                  </svg>
                  {settings.tetThemeEnabled && (
                    <TetBanhChungSealIcon className="absolute w-6 h-6 sm:w-7 sm:h-7" />
                  )}
                </div>
              </div>

              {/* Cụm nút tải ảnh bìa, đổi thứ tự & xóa Slide */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="btn-step h-9.5 px-4 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                  <ImagePlus className="w-4 h-4 shrink-0" />
                  <span>
                    {isUploadingCurrentSlide
                      ? 'Đang tải ảnh...'
                      : 'Tải ảnh bìa mới từ máy'}
                  </span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    onChange={(e) => void handleSlideImageUpload(safeSlideIdx, e)}
                    disabled={isUploadingCurrentSlide}
                    className="hidden"
                  />
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={safeSlideIdx === 0}
                    onClick={() => handleMoveSlide(safeSlideIdx, -1)}
                    title="Chuyển Slide sang trái"
                    aria-label="Chuyển Slide sang trái"
                    className="w-9 h-9 rounded-[7px] border border-[#222423]/16 bg-[#FAF9F6] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={safeSlideIdx === form.heroSlides.length - 1}
                    onClick={() => handleMoveSlide(safeSlideIdx, 1)}
                    title="Chuyển Slide sang phải"
                    aria-label="Chuyển Slide sang phải"
                    className="w-9 h-9 rounded-[7px] border border-[#222423]/16 bg-[#FAF9F6] disabled:opacity-40 flex items-center justify-center cursor-pointer"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={form.heroSlides.length <= 1}
                    onClick={() => handleRemoveSlide(safeSlideIdx)}
                    className="h-9 px-3 rounded-[7px] border border-[#222423]/16 bg-[#FFFFFF] hover:border-[#B83B2B]/50 hover:text-[#B83B2B] disabled:opacity-40 text-[12.5px] font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa slide</span>
                  </button>
                </div>
              </div>

              {/* Hướng dẫn kích thước ảnh Banner đầu trang chuẩn lên web */}
              <div className="p-3 rounded-[8px] bg-[#FAF9F6] border border-[#283E30]/18 text-[12px] leading-[1.55] text-[#4A4D4A] space-y-1">
                <p className="m-0 font-semibold text-[#283E30]">
                  Kích thước ảnh Banner đầu trang chuẩn khi chụp / tải lên:
                </p>
                <ul className="m-0 pl-4 space-y-0.5">
                  <li>
                    <strong className="text-[#222423]">Kích thước chuẩn:</strong>{' '}
                    <code className="font-semibold text-[#283E30]">1920 × 1080 px</code>{' '}
                    (tối thiểu <code className="text-[#222423]">1600 × 900 px</code>) —{' '}
                    <strong className="text-[#222423]">Khung ngang rộng tỷ lệ 16:9</strong>.
                  </li>
                  <li>
                    <strong className="text-[#222423]">Định dạng &amp; Dung lượng:</strong>{' '}
                    JPG, PNG, WebP (tối đa 5MB, nên nén &lt; 800KB để trang đầu tải nhanh).
                  </li>
                  <li>
                    <strong className="text-[#222423]">Cách căn khung khi chụp:</strong> Đặt mâm món ăn chính ở{' '}
                    <strong className="text-[#222423]">nửa bên phải hoặc chính giữa ảnh</strong> (vì nửa bên trái có lớp phủ tối để hiện chữ tiêu đề, góc dưới phải có con dấu tròn xoay).
                  </li>
                </ul>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setShowManualSlideUrl((prev) => !prev)}
                  className="text-[12px] text-[#6E716D] hover:text-[#283E30] underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  {showManualSlideUrl
                    ? 'Ẩn ô dán link ảnh Slide'
                    : 'Hoặc dán link ảnh có sẵn (nâng cao)'}
                </button>
                {showManualSlideUrl && (
                  <div className="mt-1.5">
                    <input
                      id="slide-image-url"
                      type="text"
                      aria-label={`Đường dẫn ảnh nền Slide #${safeSlideIdx + 1}`}
                      value={currentSlide.image}
                      onChange={(e) =>
                        updateSlide(safeSlideIdx, { image: e.target.value })
                      }
                      placeholder="/uploads/... hoặc đường dẫn ảnh"
                      className={ADMIN_INPUT_CLASS}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Phải (6/12): Ô nhập chữ của Slide & Con dấu xoay */}
            <div className="xl:col-span-6 space-y-4 min-w-0">
              <div>
                <label htmlFor="slide-eyebrow" className={ADMIN_LABEL_CLASS}>
                  Dòng chữ nhỏ phía trên tiêu đề
                </label>
                <input
                  id="slide-eyebrow"
                  type="text"
                  value={currentSlide.eyebrow}
                  onChange={(e) =>
                    updateSlide(safeSlideIdx, { eyebrow: e.target.value })
                  }
                  placeholder="VD: Bếp giò chả & nem tươi làm sớm mỗi sáng"
                  className={ADMIN_INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="slide-title-1" className={ADMIN_LABEL_CLASS}>
                    Tiêu đề lớn — Dòng 1
                  </label>
                  <input
                    id="slide-title-1"
                    type="text"
                    value={currentSlide.titleLine1}
                    onChange={(e) =>
                      updateSlide(safeSlideIdx, { titleLine1: e.target.value })
                    }
                    placeholder="VD: Chỉ giao giò chả"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>

                <div>
                  <label htmlFor="slide-title-2" className={ADMIN_LABEL_CLASS}>
                    Tiêu đề lớn — Dòng 2
                  </label>
                  <input
                    id="slide-title-2"
                    type="text"
                    value={currentSlide.titleLine2}
                    onChange={(e) =>
                      updateSlide(safeSlideIdx, { titleLine2: e.target.value })
                    }
                    placeholder="VD: làm mới trong ngày"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="slide-lead" className={ADMIN_LABEL_CLASS}>
                  Đoạn giới thiệu ngắn dưới tiêu đề
                </label>
                <textarea
                  id="slide-lead"
                  rows={3}
                  value={currentSlide.lead}
                  onChange={(e) =>
                    updateSlide(safeSlideIdx, { lead: e.target.value })
                  }
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>

              <div>
                <label htmlFor="hero-seal-text" className={ADMIN_LABEL_CLASS}>
                  Chữ chạy quanh con dấu tròn góc phải
                </label>
                <input
                  id="hero-seal-text"
                  type="text"
                  maxLength={65}
                  value={form.sealText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, sealText: e.target.value }))
                  }
                  placeholder="LÀM TƯƠI MỖI SÁNG · GÓI LÁ CHUỐI ·"
                  className={ADMIN_INPUT_CLASS}
                />
                {settings.tetThemeEnabled && (
                  <p className="m-0 mt-1.5 text-[11.5px] text-[#9E1B1B]">
                    Đang bật <strong>Giao diện Tết 2027</strong>: con dấu tự
                    chuyển sang bản Tết Đinh Mùi + Bánh chưng. Dòng chữ trên áp
                    dụng khi bạn chuyển về <strong>Bản cũ</strong>.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Khối 2: Dải 4 Con số nổi bật dưới Banner */}
      <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-7 border border-[#222423]/8 shadow-2xs space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="m-0 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
              CHỈ SỐ TIN CẬY
            </p>
            <h3 className="m-0 mt-0.5 font-serif text-[20px] sm:text-[22px] text-[#222423]">
              4 Con số nổi bật dưới Banner
            </h3>
          </div>
          {settings.tetThemeEnabled && (
            <span className="px-2.5 py-1 rounded-full bg-[#9E1B1B]/10 border border-[#9E1B1B]/25 text-[#9E1B1B] text-[11.5px] font-semibold">
              Đang thay bằng 4 ô Đếm ngược Tết 2027
            </span>
          )}
        </div>

        {settings.tetThemeEnabled && (
          <div className="p-3.5 rounded-[10px] bg-[#FDF7EC] border border-[#D4A024]/45 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[12.5px] text-[#4A4D4A]">
            <p className="m-0 leading-[1.55]">
              Khi đang bật <strong className="text-[#9E1B1B]">Giao diện Tết 2027</strong>,
              vị trí ngay dưới Banner tự động hiển thị{' '}
              <strong className="text-[#222423]">4 ô Đếm ngược Giao Thừa (Ngày · Giờ · Phút · Giây)</strong>.
              4 con số bên dưới sẽ hiển thị lại khi bạn chuyển sang{' '}
              <strong className="text-[#222423]">Bản cũ</strong>.
            </p>
            <div className="flex items-center gap-1.5 shrink-0">
              {['Ngày', 'Giờ', 'Phút', 'Giây'].map((u) => (
                <span
                  key={u}
                  className="px-2 py-1 rounded-[5px] bg-[#FFFDF8] border border-[#D4A024]/50 text-[#9E1B1B] text-[11px] font-bold"
                >
                  00 {u}
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {form.stats.map((stat, idx) => {
            const Icon = STAT_ICONS[idx % STAT_ICONS.length];
            return (
              <div
                key={idx}
                className="p-4 rounded-[10px] bg-[#FAF9F6] border border-[#222423]/10 space-y-3"
              >
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#222423]/8">
                  <span className="font-serif text-[22px] font-semibold text-[#283E30] price-num truncate">
                    {stat.target}
                    {stat.suffix}
                  </span>
                  <div className="w-8 h-8 rounded-[7px] bg-[#283E30]/10 text-[#283E30] flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" strokeWidth={1.8} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label
                      htmlFor={`stat-target-${idx}`}
                      className="block text-[11.5px] font-medium text-[#6E716D] mb-1"
                    >
                      Con số
                    </label>
                    <input
                      id={`stat-target-${idx}`}
                      type="number"
                      min={0}
                      value={stat.target}
                      onChange={(e) =>
                        updateStat(idx, { target: Number(e.target.value) || 0 })
                      }
                      className={`${ADMIN_INPUT_CLASS} h-9.5 price-num`}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`stat-suffix-${idx}`}
                      className="block text-[11.5px] font-medium text-[#6E716D] mb-1"
                    >
                      Hậu tố
                    </label>
                    <input
                      id={`stat-suffix-${idx}`}
                      type="text"
                      value={stat.suffix}
                      onChange={(e) => updateStat(idx, { suffix: e.target.value })}
                      placeholder=" năm / %"
                      className={`${ADMIN_INPUT_CLASS} h-9.5`}
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`stat-caption-${idx}`}
                    className="block text-[11.5px] font-medium text-[#6E716D] mb-1"
                  >
                    Chú thích bên dưới
                  </label>
                  <input
                    id={`stat-caption-${idx}`}
                    type="text"
                    value={stat.caption}
                    onChange={(e) => updateStat(idx, { caption: e.target.value })}
                    className={`${ADMIN_INPUT_CLASS} h-9.5`}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Khối 3: Studio Chuyện Bếp (#about) 2 Cột */}
      <div className="bg-[#FFFFFF] rounded-[12px] p-5 sm:p-7 border border-[#222423]/8 shadow-2xs space-y-5">
        <div>
          <p className="m-0 text-[11px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
            CHUYỆN NGHỀ GIA TRUYỀN
          </p>
          <h3 className="m-0 mt-0.5 font-serif text-[20px] sm:text-[22px] text-[#222423]">
            Mục Chuyện Bếp &amp; Cam kết chất lượng
          </h3>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Trái (5/12): Xem trước mục Chuyện Bếp trực tiếp + Tải ảnh */}
          <div className="xl:col-span-5 space-y-3.5 min-w-0">
            <div
              className={`relative overflow-hidden rounded-[10px] p-4 border space-y-3 ${
                settings.tetThemeEnabled
                  ? 'bg-[#FDF7EC] border-[#D4A024]/45'
                  : 'bg-[#F7F5F0] border-[#222423]/12'
              }`}
            >
              {settings.tetThemeEnabled && (
                <TetBlossomBranchSvg
                  variant="dao"
                  className="pointer-events-none absolute top-0 right-0 w-28 h-20 opacity-80"
                />
              )}
              <div className="relative z-10 space-y-1.5">
                <p
                  className={`m-0 text-[10px] uppercase tracking-[0.14em] font-semibold ${
                    settings.tetThemeEnabled ? 'text-[#9E1B1B]' : 'text-[#283E30]'
                  }`}
                >
                  ✦ XEM TRƯỚC CHUYỆN BẾP
                </p>
                <p className="m-0 font-serif text-[17px] leading-[1.25] font-semibold text-[#222423]">
                  {form.aboutTitleLine1 || 'Tiêu đề dòng 1'}{' '}
                  {form.aboutTitleLine2}
                </p>
                {form.aboutLead1.trim() && (
                  <p className="m-0 text-[12px] leading-[1.5] text-[#4A4D4A] line-clamp-2">
                    {form.aboutLead1}
                  </p>
                )}
              </div>

              <div className="aspect-[4/3] w-full rounded-[8px] overflow-hidden bg-[#EFECE4] border border-[#222423]/12 shadow-xs">
                <img
                  src={form.aboutImageUrl}
                  alt="Ảnh minh họa Chuyện Bếp"
                  className="w-full h-full object-cover block"
                />
              </div>

              {form.aboutBullets.filter((b) => b.trim()).length > 0 && (
                <ul className="list-none m-0 p-0 space-y-1 text-[11.5px] text-[#4A4D4A]">
                  {form.aboutBullets
                    .filter((b) => b.trim())
                    .slice(0, 3)
                    .map((b, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <Check
                          className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                            settings.tetThemeEnabled
                              ? 'text-[#9E1B1B]'
                              : 'text-[#283E30]'
                          }`}
                        />
                        <span className="line-clamp-1">{b}</span>
                      </li>
                    ))}
                </ul>
              )}
            </div>

            <label className="btn-step w-full h-10 px-4 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <ImagePlus className="w-4 h-4 shrink-0" />
              <span>
                {uploadingTarget === 'about'
                  ? 'Đang tải ảnh...'
                  : 'Tải ảnh Chuyện Bếp mới từ máy'}
              </span>
              <input
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={(e) => void handleAboutImageUpload(e)}
                disabled={uploadingTarget === 'about'}
                className="hidden"
              />
            </label>

            {/* Hướng dẫn kích thước ảnh Chuyện Bếp chuẩn lên web */}
            <div className="p-3 rounded-[8px] bg-[#FAF9F6] border border-[#283E30]/18 text-[12px] leading-[1.55] text-[#4A4D4A] space-y-1">
              <p className="m-0 font-semibold text-[#283E30]">
                Kích thước ảnh mục Chuyện Bếp chuẩn:
              </p>
              <ul className="m-0 pl-4 space-y-0.5">
                <li>
                  <strong className="text-[#222423]">Kích thước khuyên dùng:</strong>{' '}
                  <code className="font-semibold text-[#283E30]">1200 × 900 px</code>{' '}
                  (hoặc <code className="text-[#222423]">1000 × 750 px</code>) —{' '}
                  <strong className="text-[#222423]">Khung ngang tỷ lệ 4:3</strong>.
                </li>
                <li>
                  <strong className="text-[#222423]">Định dạng &amp; Bố cục:</strong> JPG, PNG, WebP (≤ 5MB). Phù hợp chụp ngang cảnh gói lá chuối, mẻ giò mới ra lò hoặc không gian bếp.
                </li>
              </ul>
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowManualAboutUrl((prev) => !prev)}
                className="text-[12px] text-[#6E716D] hover:text-[#283E30] underline bg-transparent border-0 p-0 cursor-pointer"
              >
                {showManualAboutUrl
                  ? 'Ẩn ô dán link ảnh Chuyện Bếp'
                  : 'Hoặc dán link ảnh có sẵn (nâng cao)'}
              </button>
              {showManualAboutUrl && (
                <div className="mt-1.5">
                  <input
                    id="about-image-url"
                    type="text"
                    aria-label="Đường dẫn ảnh Chuyện Bếp"
                    value={form.aboutImageUrl}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        aboutImageUrl: e.target.value,
                      }))
                    }
                    placeholder="/uploads/... hoặc đường dẫn ảnh"
                    className={ADMIN_INPUT_CLASS}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Phải (7/12): Nội dung câu chuyện & dấu tích xanh */}
          <div className="xl:col-span-7 space-y-4 min-w-0">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="about-title-1" className={ADMIN_LABEL_CLASS}>
                  Tiêu đề Chuyện Bếp — Dòng 1
                </label>
                <input
                  id="about-title-1"
                  type="text"
                  value={form.aboutTitleLine1}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, aboutTitleLine1: e.target.value }))
                  }
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="about-title-2" className={ADMIN_LABEL_CLASS}>
                  Tiêu đề Chuyện Bếp — Dòng 2
                </label>
                <input
                  id="about-title-2"
                  type="text"
                  value={form.aboutTitleLine2}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, aboutTitleLine2: e.target.value }))
                  }
                  className={ADMIN_INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label htmlFor="about-lead-1" className={ADMIN_LABEL_CLASS}>
                Đoạn kể chuyện 1
              </label>
              <textarea
                id="about-lead-1"
                rows={3}
                value={form.aboutLead1}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, aboutLead1: e.target.value }))
                }
                className={ADMIN_TEXTAREA_CLASS}
              />
            </div>

            <div>
              <label htmlFor="about-lead-2" className={ADMIN_LABEL_CLASS}>
                Đoạn kể chuyện 2
              </label>
              <textarea
                id="about-lead-2"
                rows={3}
                value={form.aboutLead2}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, aboutLead2: e.target.value }))
                }
                className={ADMIN_TEXTAREA_CLASS}
              />
            </div>

            <div className="p-4 rounded-[10px] bg-[#FAF9F6] border border-[#222423]/10 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-semibold text-[#222423]">
                  Các dòng cam kết dấu tích xanh
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      aboutBullets: [...prev.aboutBullets, ''],
                    }))
                  }
                  className="text-[12.5px] font-semibold text-[#283E30] hover:underline bg-transparent border-0 p-0 cursor-pointer"
                >
                  + Thêm dòng cam kết
                </button>
              </div>

              {form.aboutBullets.map((bullet, bIdx) => (
                <div key={bIdx} className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#283E30]/10 text-[#283E30] flex items-center justify-center shrink-0">
                    <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                  </div>
                  <input
                    type="text"
                    aria-label={`Dòng cam kết chất lượng ${bIdx + 1}`}
                    value={bullet}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        aboutBullets: prev.aboutBullets.map((item, i) =>
                          i === bIdx ? e.target.value : item,
                        ),
                      }))
                    }
                    placeholder={`Cam kết chất lượng #${bIdx + 1}`}
                    className={`${ADMIN_INPUT_CLASS} bg-[#FFFFFF]`}
                  />
                  {form.aboutBullets.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          aboutBullets: prev.aboutBullets.filter((_, i) => i !== bIdx),
                        }))
                      }
                      aria-label={`Xóa dòng cam kết ${bIdx + 1}`}
                      className="w-10 h-11 rounded-[8px] border border-[#222423]/14 bg-[#FFFFFF] hover:text-[#B83B2B] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Thanh Lưu cuối trang */}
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
                ? 'Có thay đổi chưa lưu — nhấn Lưu để cập nhật Banner & Chuyện Bếp'
                : 'Đã đồng bộ với trang cửa hàng'}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isDirty && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setForm(extractBannerStoryFields(settings))}
              className="h-11 px-3.5 rounded-[8px] border border-[#222423]/16 bg-[#FAF9F6] hover:bg-[#EFECE4] text-[#222423] text-[13px] font-medium cursor-pointer"
            >
              Hoàn tác
            </button>
          )}
          <button
            type="submit"
            disabled={saving || uploadingTarget !== null}
            className="btn-step flex-1 sm:flex-initial h-11 px-6 rounded-[8px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-60 text-[#FFFFFF] text-[14px] font-semibold inline-flex items-center justify-center gap-2 border-0 cursor-pointer shadow-xs"
          >
            <Save className="w-4 h-4 shrink-0" />
            <span>{saving ? 'Đang lưu...' : 'Lưu Banner & Chuyện bếp'}</span>
          </button>
        </div>
      </div>

      {/* Thanh Lưu ghim nổi dưới đáy màn hình khi chủ quán vừa sửa Banner / Chuyện bếp */}
      {isDirty && (
        <div className="fixed bottom-3 left-3 right-3 lg:left-[296px] lg:right-8 z-40 bg-[#18221D] text-[#FAF7F2] rounded-[12px] p-3.5 sm:px-5 border border-[#D99B26]/50 shadow-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-[#D99B26] animate-pulse shrink-0" />
            <span className="text-[13.5px] font-medium truncate">
              Bạn vừa sửa Banner / Chuyện bếp — Bấm Lưu để áp dụng lên web
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={saving}
              onClick={() => setForm(extractBannerStoryFields(settings))}
              className="h-10 px-3.5 rounded-[8px] border border-[#FFFFFF]/20 bg-transparent hover:bg-[#FFFFFF]/10 text-[#FAF7F2] text-[13px] font-medium cursor-pointer"
            >
              Hoàn tác
            </button>
            <button
              type="submit"
              disabled={saving || uploadingTarget !== null}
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
