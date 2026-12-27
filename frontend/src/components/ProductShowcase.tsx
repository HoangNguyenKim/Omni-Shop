import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import type { Product } from '../types/shop';
import { formatVND } from '../utils/format';
import { TetBlossomBranchSvg } from './Tet2027Theme';

interface ProductShowcaseProps {
  featuredProduct?: Product | null;
  onNavigateMenu?: () => void;
}

const SETTLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function ProductShowcase({
  featuredProduct,
  onNavigateMenu,
}: ProductShowcaseProps) {
  const { settings } = useSiteSettings();
  const isTet = settings.tetThemeEnabled;

  const dishName =
    featuredProduct?.name || 'Giò Lụa Gia Truyền Thượng Hạng';
  const dishDesc =
    featuredProduct?.description ||
    'Thịt nạc thăn nóng dẻo quết tay cùng nước mắm cốt nhĩ, gói chặt trong lá chuối hột cho hương thơm dịu nhẹ — món chủ đạo không thể thiếu trên mâm cỗ đầu xuân.';
  const dishImage =
    featuredProduct?.imageUrl || '/images/products/gio-lua-la-chuoi.jpg';
  const dishPrice = featuredProduct?.price ?? 135000;
  const dishUnit = featuredProduct?.weightOrUnit || 'Đòn 500g';

  // Nếu mô tả cũ còn nhắc bảng giá bên dưới thì tự dùng câu dẫn gọn khớp thiết kế mới
  const rawDesc = settings.menuDescription.trim();
  const menuTagline =
    !rawDesc || rawDesc.includes('+ Giỏ') || rawDesc.includes('từng nhóm')
      ? 'Đặc sản thủ công gói mới mỗi ngày — sẵn sàng cho mâm cỗ Tết trọn vị.'
      : rawDesc;

  const handleGoMenu = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (
      !onNavigateMenu ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    e.preventDefault();
    onNavigateMenu();
  };

  return (
    <section
      id="thuc-don"
      aria-labelledby="menu-heading"
      className="relative overflow-hidden py-16 md:py-24 lg:min-h-[calc(100svh-78px)] lg:flex lg:items-center bg-[#EFECE4]"
    >
      {/* Họa tiết hoa mai nhẹ 2 góc trên khi bật chủ đề Tết */}
      {isTet && (
        <>
          <TetBlossomBranchSvg
            variant="mai"
            className="hidden md:block pointer-events-none absolute top-0 left-0 w-36 h-24 opacity-60 -scale-x-100"
          />
          <TetBlossomBranchSvg
            variant="mai"
            className="hidden md:block pointer-events-none absolute top-0 right-0 w-36 h-24 opacity-60"
          />
        </>
      )}

      <div className="relative z-10 wrap w-full">
        {/* Hàng tiêu đề: Trái là ✦ MENU / Thực đơn · Phải là mô tả ngắn + nút Mua hàng ngay */}
        <div
          className={`flex flex-col lg:flex-row lg:items-center justify-between gap-5 lg:gap-8 pb-7 sm:pb-9 border-b ${
            isTet ? 'border-[#D4A024]/30' : 'border-[#222423]/12'
          }`}
        >
          <div className="shrink-0">
            <p className="m-0 mb-2 inline-flex items-center gap-2 text-[20px] uppercase tracking-[0.12em] font-semibold text-[#283E30]">
              <span>✦</span>
              <span>MENU</span>
            </p>
            <h2
              id="menu-heading"
              className="m-0 font-serif text-[32px] sm:text-[38px] md:text-[46px] leading-[1.1] text-[#222423]"
            >
              {settings.menuTitle.trim() || 'Thực đơn'}
            </h2>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center lg:justify-end gap-4 sm:gap-6 flex-1 min-w-0">
            <p className="m-0 text-[14.5px] sm:text-[15.5px] leading-[1.6] text-[#4A4D4A] max-w-[44ch] lg:text-right">
              {menuTagline}
            </p>

            {onNavigateMenu && (
              <motion.a
                href="/menu"
                onClick={handleGoMenu}
                initial={{ opacity: 0, x: 30, scale: 0.9 }}
                whileInView={{ opacity: 1, x: 0, scale: 1 }}
                viewport={{ once: true, amount: 0.35 }}
                transition={{
                  duration: 0.55,
                  delay: 0.14,
                  ease: SETTLE_EASE,
                }}
                whileHover={{ y: -2, scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                className={`group relative overflow-hidden shrink-0 inline-flex items-center justify-center gap-2.5 h-12 sm:h-[52px] px-7 sm:px-8 rounded-full text-[14.5px] sm:text-[15px] font-semibold whitespace-nowrap no-underline cursor-pointer transition-shadow ${
                  isTet
                    ? 'bg-[#8E1616] hover:bg-[#731010] text-[#FFF9EC] border border-[#E5B84B]/70 ring-4 ring-[#E5B84B]/18 shadow-[0_14px_28px_-10px_rgba(142,22,22,0.58)] hover:shadow-[0_18px_32px_-10px_rgba(142,22,22,0.72)]'
                    : 'bg-[#283E30] hover:bg-[#1E3024] text-[#FAF7F2] border border-[#283E30] shadow-[0_12px_24px_-10px_rgba(40,62,48,0.5)]'
                }`}
              >
                <motion.span
                  aria-hidden="true"
                  initial={{ x: '-130%' }}
                  whileInView={{ x: '230%' }}
                  viewport={{ once: true, amount: 0.35 }}
                  transition={{
                    duration: 0.9,
                    delay: 0.45,
                    ease: SETTLE_EASE,
                  }}
                  className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-[#FFF4D2]/30 to-transparent"
                />
                <span className="relative z-10">Mua hàng ngay</span>
                <ArrowRight
                  className="relative z-10 w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-1"
                  strokeWidth={2.2}
                />
              </motion.a>
            )}
          </div>
        </div>

        {/* Thẻ món Đề Xuất lớn chuẩn bố cục 2 cột ngang */}
        <motion.article
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.55, ease: SETTLE_EASE }}
          className={`mt-8 sm:mt-10 rounded-[14px] overflow-hidden grid grid-cols-1 md:grid-cols-12 ${
            isTet
              ? 'bg-[#FFFDF8] border border-[#D4A024]/45 shadow-[0_18px_40px_-24px_rgba(123,17,17,0.22)]'
              : 'bg-[#FFFFFF] border border-[#222423]/12 shadow-[0_16px_36px_-22px_rgba(34,36,35,0.16)]'
          }`}
        >
          {/* Cột ảnh bên trái */}
          <a
            href="/menu"
            onClick={handleGoMenu}
            aria-label={`Xem món ${dishName} trong thực đơn`}
            className="group relative md:col-span-5 lg:col-span-4 bg-[#E6E1D6] min-h-[220px] sm:min-h-[260px] md:min-h-[300px] overflow-hidden block"
          >
            <img
              src={dishImage}
              alt={dishName}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover block transition-transform duration-500 group-hover:scale-105"
            />
          </a>

          {/* Cột nội dung bên phải */}
          <div className="md:col-span-7 lg:col-span-8 p-6 sm:p-8 lg:p-10 flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <p
                className={`m-0 inline-flex items-center gap-2 text-[11.5px] uppercase tracking-[0.14em] font-bold ${
                  isTet ? 'text-[#9E1B1B]' : 'text-[#283E30]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block w-[3px] h-3.5 rounded-full ${
                    isTet ? 'bg-[#9E1B1B]' : 'bg-[#283E30]'
                  }`}
                />
                <span>{settings.brandName} ĐỀ XUẤT</span>
              </p>

              <h3 className="m-0 font-serif text-[24px] sm:text-[28px] lg:text-[32px] font-semibold leading-[1.2] text-[#222423]">
                {dishName}
              </h3>

              <p className="m-0 text-[14.5px] sm:text-[15.5px] leading-[1.7] text-[#4A4D4A] max-w-[60ch] line-clamp-3">
                {dishDesc}
              </p>
            </div>

            <div
              className={`pt-5 border-t border-dashed flex flex-wrap items-center justify-between gap-4 ${
                isTet ? 'border-[#D4A024]/45' : 'border-[#222423]/16'
              }`}
            >
              <div className="flex items-baseline flex-wrap gap-x-2.5 gap-y-1">
                <span
                  className={`price-num font-serif text-[23px] sm:text-[26px] font-bold ${
                    isTet ? 'text-[#9E1B1B]' : 'text-[#283E30]'
                  }`}
                >
                  {formatVND(dishPrice)}
                </span>
                <span className="text-[13.5px] text-[#6E716D]">
                  / {dishUnit} · có đủ quy cách chọn
                </span>
              </div>

              {onNavigateMenu && (
                <a
                  href="/menu"
                  onClick={handleGoMenu}
                  className={`btn-step group inline-flex items-center justify-center gap-1.5 h-10 sm:h-11 px-5 sm:px-6 rounded-full text-[13.5px] sm:text-[14px] font-semibold no-underline border transition-colors ${
                    isTet
                      ? 'bg-[#FFFFFF] hover:bg-[#9E1B1B] border-[#9E1B1B]/45 hover:border-[#9E1B1B] text-[#9E1B1B] hover:text-[#FFF9EC]'
                      : 'bg-[#FFFFFF] hover:bg-[#283E30] border-[#283E30]/45 hover:border-[#283E30] text-[#283E30] hover:text-[#FFFFFF]'
                  }`}
                >
                  <span>Đặt món này</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
                </a>
              )}
            </div>
          </div>
        </motion.article>
      </div>
    </section>
  );
}
