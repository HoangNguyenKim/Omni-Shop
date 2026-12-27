import { Phone, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import {
  getDynamicContactUrl,
  useSiteSettings,
} from '../context/SiteSettingsContext';
import { formatVND } from '../utils/format';

export function FloatingSectionDotsAndDock() {
  const { totalQuantity, totalAmount, isDrawerOpen, openDrawer } = useCart();
  const { settings } = useSiteSettings();

  if (isDrawerOpen) {
    return null;
  }

  const telHref = `tel:${settings.hotline.replace(/\s+/g, '')}`;
  const zaloHref = getDynamicContactUrl('ZALO', settings);

  return (
    <>
      {/* Cụm 2 nút icon tròn gọn góc trái dưới trên Desktop — rê chuột vào mới mở chữ */}
      <div className="hidden md:flex flex-col items-start gap-2.5 fixed left-5 bottom-5 z-30">
        <a
          href={telHref}
          aria-label="Gọi đặt món"
          className="group relative inline-flex items-center h-11 rounded-full bg-[#222423] hover:bg-[#343735] text-[#FFFFFF] text-[13.5px] font-medium no-underline shadow-lg overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] px-3 hover:pr-4 focus-visible:pr-4"
        >
          <Phone className="w-5 h-5 shrink-0" strokeWidth={1.9} />
          <span className="max-w-0 opacity-0 whitespace-nowrap overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:max-w-[150px] group-hover:opacity-100 group-hover:ml-2.5 group-focus-visible:max-w-[150px] group-focus-visible:opacity-100 group-focus-visible:ml-2.5">
            Gọi đặt món
          </span>
        </a>

        <button
          type="button"
          onClick={openDrawer}
          aria-label={
            totalQuantity > 0
              ? `Chốt đơn (${totalQuantity} món)`
              : 'Mở giỏ đặt món'
          }
          className="group relative inline-flex items-center h-11 rounded-full bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[13.5px] font-medium cursor-pointer border-0 shadow-lg transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] px-3 hover:pr-4 focus-visible:pr-4"
        >
          <span className="relative inline-flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" strokeWidth={1.9} />
            {totalQuantity > 0 && (
              <span className="price-num absolute -top-2 -right-2 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F4CE6A] text-[#7B1111] text-[10.5px] font-bold flex items-center justify-center shadow-xs">
                {totalQuantity}
              </span>
            )}
          </span>
          <span className="price-num max-w-0 opacity-0 whitespace-nowrap overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:max-w-[180px] group-hover:opacity-100 group-hover:ml-2.5 group-focus-visible:max-w-[180px] group-focus-visible:opacity-100 group-focus-visible:ml-2.5">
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
