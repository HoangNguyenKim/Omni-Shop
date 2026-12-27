import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { ArrowRight, Menu, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCart } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { TetHeaderDecorSvg } from './Tet2027Theme';

export const KWEB_SECTIONS = [
  { id: 'signature', label: 'Món nổi bật' },
  { id: 'thuc-don', label: 'Thực đơn' },
  { id: 'pre-order', label: 'Đặt cỗ · Biếu' },
  { id: 'visit', label: 'Đường đến' },
] as const;

export function Header({ onNavigateMenu }: { onNavigateMenu?: () => void }) {
  const { totalQuantity, openDrawer, cartButtonRef, cartBumpKey } = useCart();
  const { settings } = useSiteSettings();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('signature');
  const [logoLoadFailed, setLogoLoadFailed] = useState(false);

  useEffect(() => {
    setLogoLoadFailed(false);
  }, [settings.logoUrl]);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-32% 0px -52% 0px' },
    );

    for (const sec of KWEB_SECTIONS) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const handleSmoothNav = (
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string,
  ) => {
    const target = document.querySelector(href);
    if (target) {
      e.preventDefault();
      setMobileMenuOpen(false);
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const hasCustomLogo = settings.logoUrl.trim().length > 0 && !logoLoadFailed;
  const isTet = settings.tetThemeEnabled;

  return (
    <header
      className={`sticky top-0 z-40 relative overflow-x-clip ${
        isTet
          ? 'bg-gradient-to-r from-[#7B1111] via-[#9E1B1B] to-[#7B1111] border-b-2 border-[#E5B84B]/70 shadow-sm'
          : 'bg-[#F7F5F0] border-b border-[#222423]/10'
      }`}
    >
      {isTet && <TetHeaderDecorSvg />}
      <div className="relative z-10 wrap h-[70px] md:h-[78px] flex items-center justify-between gap-2 sm:gap-4">
        {/* Logo tuỳ chỉnh hoặc hình minh họa nét mảnh + Tên tiệm */}
        <a
          href="#top"
          onClick={(e) => handleSmoothNav(e, '#top')}
          className={`inline-flex items-center gap-2 sm:gap-3 min-w-0 no-underline group ${
            isTet ? 'text-[#FFF9EC]' : 'text-[#222423]'
          }`}
        >
          {hasCustomLogo ? (
            <img
              src={settings.logoUrl}
              alt={settings.brandName}
              onError={() => setLogoLoadFailed(true)}
              className={`w-9 h-9 md:w-10 md:h-10 object-contain shrink-0 ${
                isTet
                  ? 'rounded-full bg-[#FFF9EC] p-0.5 ring-2 ring-[#F4CE6A]/85 shadow-xs'
                  : 'rounded-[3px]'
              }`}
            />
          ) : (
            <svg
              aria-hidden="true"
              viewBox="0 0 48 40"
              className={`w-8 h-7 min-[360px]:w-9 min-[360px]:h-8 sm:w-11 sm:h-9 shrink-0 transition-transform duration-200 group-hover:scale-105 ${
                isTet ? 'text-[#F4CE6A]' : 'text-[#283E30]'
              }`}
              fill="none"
            >
              {/* Hình đòn giò gói lá chuối buộc lạt truyền thống nét vẽ tay */}
              <ellipse
                cx="22"
                cy="24"
                rx="17"
                ry="10"
                stroke="currentColor"
                strokeWidth="1.8"
                fill={isTet ? '#7B1111' : '#EFECE4'}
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
            <span
              className={`block font-serif text-[15.5px] min-[360px]:text-[17px] sm:text-[19px] md:text-[21px] font-semibold tracking-[-0.02em] truncate ${
                isTet ? 'text-[#FFF9EC]' : 'text-[#222423]'
              }`}
            >
              {settings.brandName}
            </span>
            {settings.brandSubtitle.trim() !== '' && (
              <span
                className={`hidden min-[400px]:block text-[9.5px] sm:text-[10.5px] uppercase tracking-[0.09em] sm:tracking-[0.14em] font-medium mt-0.5 truncate max-w-[170px] sm:max-w-[260px] md:max-w-[320px] ${
                  isTet ? 'text-[#F4CE6A]' : 'text-[#6E716D]'
                }`}
              >
                {settings.brandSubtitle}
              </span>
            )}
          </div>
        </a>

        {/* Thanh điều hướng một dòng */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden lg:flex items-center gap-4 xl:gap-7"
        >
          {KWEB_SECTIONS.map((item) => {
            const isActive = activeSection === item.id;
            return (
              <a
                key={item.id}
                href={`#${item.id}`}
                onClick={(e) => handleSmoothNav(e, `#${item.id}`)}
                className={`text-[13.5px] xl:text-[14.5px] font-medium whitespace-nowrap no-underline transition-colors ${
                  isTet
                    ? isActive
                      ? 'text-[#F4CE6A] font-semibold underline decoration-[#F4CE6A] underline-offset-4'
                      : 'text-[#FFF6DF]/92 hover:text-[#F4CE6A]'
                    : isActive
                      ? 'text-[#283E30] font-semibold'
                      : 'text-[#222423]/80 hover:text-[#283E30]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Nút CTA bên phải: Có món (>0) hiện "Đơn hàng" mở giỏ, trống (=0) hiện "Đặt Món Ngay" qua /menu */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          <motion.button
            ref={cartButtonRef}
            key={cartBumpKey}
            type="button"
            onClick={() => {
              if (totalQuantity > 0) {
                openDrawer();
              } else if (onNavigateMenu) {
                onNavigateMenu();
              } else {
                openDrawer();
              }
            }}
            initial={cartBumpKey > 0 ? { scale: 1 } : false}
            animate={
              cartBumpKey > 0
                ? { scale: [1, 1.09, 0.97, 1] }
                : undefined
            }
            transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
            aria-label={
              totalQuantity > 0
                ? `Mở đơn hàng (${totalQuantity} món)`
                : 'Đặt Món Ngay — Mở trang thực đơn'
            }
            className={`btn-step inline-flex items-center gap-1.5 sm:gap-2 h-11 px-3.5 md:px-5 rounded-[3px] text-[13.5px] sm:text-[14px] font-semibold whitespace-nowrap cursor-pointer ${
              isTet
                ? 'bg-[#F4CE6A] hover:bg-[#FFE08A] text-[#7B1111] border border-[#FFF4D2]/70 shadow-xs'
                : 'bg-[#283E30] hover:bg-[#1E3024] text-[#FAF7F2] border-0 font-medium'
            }`}
          >
            <ShoppingBag
              className={`w-4 h-4 shrink-0 ${
                isTet ? 'text-[#7B1111]' : 'text-[#FAF7F2]'
              }`}
              strokeWidth={2}
            />
            <span>{totalQuantity > 0 ? 'Đơn hàng' : 'Đặt Món Ngay'}</span>
            {totalQuantity > 0 && (
              <span
                className={`price-num inline-flex items-center justify-center min-w-[21px] h-[21px] px-1.5 rounded-full text-[12px] font-bold ${
                  isTet
                    ? 'bg-[#9E1B1B] text-[#FFF9EC]'
                    : 'bg-[#B83B2B] text-[#FFFFFF]'
                }`}
              >
                {totalQuantity}
              </span>
            )}
          </motion.button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-nav-sheet"
            aria-label={mobileMenuOpen ? 'Đóng menu' : 'Mở menu điều hướng'}
            className={`lg:hidden inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-[3px] border cursor-pointer ${
              isTet
                ? 'border-[#F4CE6A]/65 bg-[#5E0B0B]/70 text-[#FFF9EC]'
                : 'border-[#222423]/18 bg-[#FFFFFF] text-[#222423]'
            }`}
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" strokeWidth={1.9} />
            ) : (
              <Menu className="w-5 h-5" strokeWidth={1.9} />
            )}
          </button>
        </div>
      </div>

      {/* Thanh tiến độ đọc trang mảnh */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: smoothProgress }}
        className="h-[2px] bg-[#283E30] origin-left"
      />

      {/* Menu Mobile */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            id="mobile-nav-sheet"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2 }}
            className="lg:hidden bg-[#F7F5F0] border-t border-[#222423]/12 max-h-[calc(100dvh-70px)] md:max-h-[calc(100dvh-80px)] overflow-y-auto"
          >
            <div className="wrap py-3 pb-6 flex flex-col">
              {KWEB_SECTIONS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => handleSmoothNav(e, `#${item.id}`)}
                  className="h-12 flex items-center text-[15.5px] font-medium text-[#222423] border-b border-[#222423]/10 no-underline"
                >
                  {item.label}
                </a>
              ))}
              {onNavigateMenu && (
                <a
                  href="/menu"
                  onClick={(e) => {
                    if (
                      e.metaKey ||
                      e.ctrlKey ||
                      e.shiftKey ||
                      e.altKey ||
                      e.button !== 0
                    ) {
                      return;
                    }
                    e.preventDefault();
                    setMobileMenuOpen(false);
                    onNavigateMenu();
                  }}
                  className="mt-3 h-11 px-4 rounded-[4px] flex items-center justify-center gap-2 text-[14.5px] font-semibold bg-[#9E1B1B] text-[#FFF9EC] border border-[#E5B84B]/60 no-underline"
                >
                  <span>Đặt Món Ngay</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </a>
              )}
              <div className="pt-3 pb-1 text-[13px] text-[#6E716D] space-y-1">
                <p className="m-0">{settings.district}</p>
                <p className="m-0">{settings.hours}</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
