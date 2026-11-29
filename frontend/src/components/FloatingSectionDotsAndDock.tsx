import { Phone, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCart } from '../context/CartContext';
import {
  getDynamicContactUrl,
  useSiteSettings,
} from '../context/SiteSettingsContext';
import { formatVND } from '../utils/format';
import { KWEB_SECTIONS } from './Header';

export function FloatingSectionDotsAndDock() {
  const { totalQuantity, totalAmount, isDrawerOpen, openDrawer } = useCart();
  const { settings } = useSiteSettings();
  const [activeId, setActiveId] = useState<string>('signature');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setActiveId(entry.target.id);
          }
        }
      },
      { rootMargin: '-35% 0px -50% 0px' },
    );

    for (const sec of KWEB_SECTIONS) {
      const el = document.getElementById(sec.id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  if (isDrawerOpen) {
    return null;
  }

  const telHref = `tel:${settings.hotline.replace(/\s+/g, '')}`;
  const zaloHref = getDynamicContactUrl('ZALO', settings);

  return (
    <>
      {/* Thanh 6 chấm điều hướng dọc cạnh phải (.op-dots chuẩn mẫu KWEB) */}
      <nav
        aria-label="Điều hướng nhanh từng phần"
        className="hidden xl:flex flex-col gap-3.5 fixed right-5 top-1/2 -translate-y-1/2 z-30"
      >
        {KWEB_SECTIONS.map((sec) => {
          const isActive = activeId === sec.id;
          const showTooltip = isActive || hoveredId === sec.id;
          return (
            <div
              key={sec.id}
              className="relative flex items-center justify-end"
              onMouseEnter={() => setHoveredId(sec.id)}
              onMouseLeave={() => setHoveredId(null)}
            >
              {showTooltip && (
                <span
                  className={`mr-2.5 px-2.5 py-1 rounded-[3px] text-[11.5px] font-medium whitespace-nowrap pointer-events-none shadow-xs transition-opacity ${
                    isActive
                      ? 'bg-[#283E30] text-[#FFFFFF]'
                      : 'bg-[#222423]/85 text-[#FFFFFF]'
                  }`}
                >
                  {sec.label}
                </span>
              )}

              <button
                type="button"
                onClick={() => scrollToSection(sec.id)}
                aria-label={`Chuyển đến ${sec.label}`}
                aria-current={isActive ? 'true' : undefined}
                className={`w-2.5 h-2.5 rounded-full cursor-pointer transition-all border ${
                  isActive
                    ? 'bg-[#283E30] border-[#283E30] scale-125'
                    : 'bg-[#FFFFFF]/80 border-[#222423]/45 hover:border-[#283E30]'
                }`}
              />
            </div>
          );
        })}
      </nav>

      {/* Cụm 2 nút chữ nhật xếp chồng góc trái dưới trên Desktop (chuẩn mẫu KWEB) */}
      <div className="hidden md:flex flex-col gap-1.5 fixed left-5 bottom-5 z-30 shadow-lg">
        <a
          href={telHref}
          className="btn-step inline-flex items-center gap-2.5 h-11 px-4 rounded-[2px] bg-[#222423] hover:bg-[#343735] text-[#FFFFFF] text-[13.5px] font-medium no-underline"
        >
          <Phone className="w-4 h-4" />
          <span>Gọi đặt món</span>
        </a>

        <button
          type="button"
          onClick={openDrawer}
          className="btn-step inline-flex items-center gap-2.5 h-11 px-4 rounded-[2px] bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[13.5px] font-medium cursor-pointer border-0"
        >
          <ShoppingBag className="w-4 h-4" />
          <span className="price-num">
            {totalQuantity > 0
              ? `Chốt đơn (${totalQuantity} món)`
              : 'Mở giỏ đặt món'}
          </span>
        </button>
      </div>

      {/* Thanh đáy 2 nút 50/50 trên Điện thoại (chuẩn Mobile Bar của mẫu KWEB) */}
      <nav
        aria-label="Thanh đặt hàng nhanh trên điện thoại"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-2 bg-[#222423] border-t border-[#FFFFFF]/15 pb-[env(safe-area-inset-bottom)]"
      >
        <a
          href={zaloHref}
          target="_blank"
          rel="noopener noreferrer"
          className="min-w-0 h-12 px-2 min-[380px]:px-3 flex items-center justify-center gap-1.5 min-[380px]:gap-2 bg-[#222423] text-[#FFFFFF] text-[13px] min-[380px]:text-[14px] font-medium no-underline"
        >
          <Phone className="w-4 h-4 shrink-0" />
          <span className="truncate">Chat Zalo bếp</span>
        </a>

        <button
          type="button"
          onClick={openDrawer}
          aria-label={
            totalQuantity > 0
              ? `Mở giỏ đặt món, ${totalQuantity} món, tạm tính ${formatVND(totalAmount)}`
              : 'Mở giỏ đặt món, hiện có 0 món'
          }
          className="min-w-0 h-12 px-2 min-[380px]:px-3 flex items-center justify-center gap-1.5 min-[380px]:gap-2 bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[13px] min-[380px]:text-[14px] font-medium cursor-pointer border-0 price-num"
        >
          <ShoppingBag className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {totalQuantity > 0
              ? `Giỏ (${totalQuantity}) · ${formatVND(totalAmount)}`
              : 'Giỏ đặt món (0)'}
          </span>
        </button>
      </nav>
    </>
  );
}
