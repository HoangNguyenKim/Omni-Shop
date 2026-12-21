import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { TetBanhChungSealIcon } from './Tet2027Theme';
import { FALLBACK_SITE_SETTINGS } from '../data/fallbackCatalog';

const SETTLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function HeroSection() {
  const { settings } = useSiteSettings();
  const slides =
    settings.heroSlides.length > 0
      ? settings.heroSlides
      : FALLBACK_SITE_SETTINGS.heroSlides;

  const [slideIndex, setSlideIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (slideIndex >= slides.length) {
      setSlideIndex(0);
    }
  }, [slideIndex, slides.length]);

  useEffect(() => {
    if (paused || prefersReducedMotion || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setSlideIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [paused, prefersReducedMotion, slides.length]);

  const safeIndex = slideIndex >= slides.length ? 0 : slideIndex;
  const current = slides[safeIndex] ?? slides[0];

  const handleScrollTo = (
    e: React.MouseEvent<HTMLAnchorElement>,
    selector: string,
  ) => {
    const el = document.querySelector(selector);
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section
      id="top"
      aria-label="Giới thiệu bếp đặc sản trong ngày"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative w-full min-h-[500px] md:h-[650px] lg:h-[684px] pt-14 pb-24 md:pt-0 md:pb-0 flex items-center overflow-hidden bg-[#1D201E]"
    >
      {/* Lớp ảnh nền Full-bleed chuyển cảnh mượt chuẩn mẫu KWEB */}
      <AnimatePresence mode="sync">
        <motion.img
          key={`${current.id}-${current.image}`}
          src={current.image}
          alt={current.imageAlt}
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.9, ease: SETTLE_EASE }}
          className="absolute inset-0 w-full h-full object-cover object-center"
          fetchPriority="high"
        />
      </AnimatePresence>

      {/* Lớp phủ tối dần từ trái sang phải (Gradient Scrim) để chữ trắng nổi bật rõ nét */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-[#171A18]/88 via-[#171A18]/62 to-[#171A18]/22"
      />

      {/* Nội dung chữ căn trái trên khung wrap */}
      <div className="relative z-10 wrap min-w-0">
        <div className="max-w-[610px] text-[#FFFFFF]">
          <AnimatePresence mode="wait">
            <motion.div
              key={current.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.5, ease: SETTLE_EASE }}
            >
              <p className="m-0 mb-3.5 sm:mb-4 flex items-start gap-2 text-[12.5px] min-[380px]:text-[13px] md:text-[13.5px] font-medium tracking-[0.03em] text-[#FFFFFF]/85">
                <span aria-hidden="true" className="text-[#D99B26] shrink-0">
                  ✦
                </span>
                <span>{current.eyebrow}</span>
              </p>

              <h1 className="m-0 font-serif text-[30px] min-[380px]:text-[36px] sm:text-[50px] lg:text-[60px] leading-[1.14] sm:leading-[1.12] tracking-[-0.02em] text-[#FFFFFF] font-medium">
                <span className="block">{current.titleLine1}</span>
                {current.titleLine2 && (
                  <span className="block mt-1">{current.titleLine2}</span>
                )}
              </h1>

              <p className="mt-4 sm:mt-5 mb-0 text-[14.5px] min-[380px]:text-[15.5px] md:text-[17px] leading-[1.65] md:leading-[1.68] text-[#FFFFFF]/88 max-w-[52ch]">
                {current.lead}
              </p>
            </motion.div>
          </AnimatePresence>

          {/* Cặp nút CTA chữ nhật chuẩn mẫu KWEB: Xanh rừng đậm + Đen viền trắng */}
          <div className="mt-6 sm:mt-8 flex flex-wrap items-center gap-3 sm:gap-3.5">
            <a
              href="#signature"
              onClick={(e) => handleScrollTo(e, '#signature')}
              className="btn-step w-full min-[420px]:w-auto inline-flex items-center justify-center h-12 px-5 sm:px-7 rounded-[2px] bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[15px] font-medium no-underline"
            >
              Xem món nổi bật
            </a>

            <a
              href="#bake-time"
              onClick={(e) => handleScrollTo(e, '#bake-time')}
              className="btn-step w-full min-[420px]:w-auto inline-flex items-center justify-center h-12 px-5 sm:px-7 rounded-[2px] bg-[#181B19]/75 hover:bg-[#181B19] border border-[#FFFFFF]/80 text-[#FFFFFF] text-[15px] font-medium no-underline"
            >
              Xem giờ ra lò
            </a>
          </div>
        </div>
      </div>

      {/* Bộ điều khiển Slide ở giữa đáy Hero (< ▬ ● >) */}
      {slides.length > 1 && (
        <div className="absolute bottom-5 md:bottom-6 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              setSlideIndex(
                (prev) => (prev - 1 + slides.length) % slides.length,
              )
            }
            aria-label="Ảnh trước"
            className="w-10 h-10 rounded-full border border-[#FFFFFF]/55 bg-[#171A18]/65 hover:bg-[#171A18]/90 text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlideIndex(idx)}
                aria-label={`Chuyển tới slide ${idx + 1}`}
                className="min-w-6 h-8 flex items-center justify-center bg-transparent border-0 p-1 cursor-pointer"
              >
                <span
                  className={`block h-2 rounded-full transition-all duration-300 ${
                    idx === safeIndex
                      ? 'w-6 bg-[#FFFFFF]'
                      : 'w-2 bg-[#FFFFFF]/50 hover:bg-[#FFFFFF]/80'
                  }`}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSlideIndex((prev) => (prev + 1) % slides.length)}
            aria-label="Ảnh tiếp theo"
            className="w-10 h-10 rounded-full border border-[#FFFFFF]/55 bg-[#171A18]/65 hover:bg-[#171A18]/90 text-[#FFFFFF] flex items-center justify-center cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Con dấu mộc tròn xoay chậm góc phải dưới (tự đổi sang phiên bản Tết Đinh Mùi 2027 khi bật) */}
      {(settings.tetThemeEnabled || settings.sealText.trim() !== '') && (
        <div
          aria-hidden="true"
          className={`hidden md:flex items-center justify-center absolute right-12 lg:right-24 bottom-12 z-20 w-32 h-32 rounded-full backdrop-blur-[2px] shadow-lg ${
            settings.tetThemeEnabled
              ? 'bg-[#8E1515]/88 border-2 border-[#E5B84B]'
              : 'bg-[#181B19]/78 border border-[#FFFFFF]/35'
          }`}
        >
          <svg viewBox="0 0 120 120" className="w-28 h-28 seal-spin">
            <defs>
              <path
                id="kwebSealCircle"
                d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
              />
            </defs>
            <text
              fill={settings.tetThemeEnabled ? '#F7D57E' : '#FFFFFF'}
              fontSize="8.3"
              fontWeight="600"
              letterSpacing="2.1px"
            >
              <textPath href="#kwebSealCircle" startOffset="0%">
                {settings.tetThemeEnabled
                  ? 'XUÂN ĐINH MÙI 2027 · GIÒ LỄ BUỘC LẠT ĐỎ · '
                  : settings.sealText}
              </textPath>
            </text>
          </svg>
          {settings.tetThemeEnabled ? (
            <TetBanhChungSealIcon className="absolute w-10 h-10" />
          ) : (
            <svg
              viewBox="0 0 36 36"
              className="absolute w-9 h-9 text-[#FFFFFF]"
              fill="none"
            >
              <ellipse
                cx="18"
                cy="19"
                rx="12"
                ry="7"
                stroke="currentColor"
                strokeWidth="1.5"
              />
              <path
                d="M13 12.5V25.5M18 12V26M23 12.5V25.5"
                stroke="currentColor"
                strokeWidth="1.3"
              />
            </svg>
          )}
        </div>
      )}
    </section>
  );
}
