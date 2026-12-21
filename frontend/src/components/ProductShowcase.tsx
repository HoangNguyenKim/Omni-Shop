import { AnimatePresence, motion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  BanhChungSvg,
  TetBlossomBranchSvg,
  TetCornerOrnamentSvg,
} from './Tet2027Theme';
import type { Category, Product } from '../types/shop';
import { formatVND } from '../utils/format';

interface ProductShowcaseProps {
  categories: Category[];
  products: Product[];
  usingFallback: boolean;
  onSelectProduct: (product: Product) => void;
}

const SETTLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function MenuPriceRow({
  product,
  onSelectProduct,
}: {
  product: Product;
  onSelectProduct: (product: Product) => void;
}) {
  const { addItem, items } = useCart();
  const [justAdded, setJustAdded] = useState(false);

  const inCartQty =
    items.find((entry) => entry.product.id === product.id)?.quantity ?? 0;

  const isOutOfStock = !product.isAvailable;

  const handleQuickAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    addItem(product, 1, e.currentTarget);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1000);
  };

  return (
    <div className="py-3.5 sm:py-4 border-b border-[#222423]/10 last:border-b-0 group flex flex-col sm:block">
      <div className="contents sm:flex sm:items-baseline sm:justify-between sm:gap-2">
        <button
          type="button"
          onClick={() => onSelectProduct(product)}
          className={`order-1 self-start sm:self-auto min-w-0 text-left bg-transparent border-0 p-0 cursor-pointer font-sans text-[15.5px] md:text-[16px] leading-[1.35] font-semibold transition-colors ${
            isOutOfStock
              ? 'text-[#6E716D] hover:text-[#222423]'
              : 'text-[#222423] group-hover:text-[#283E30]'
          }`}
        >
          <span>{product.name}</span>
          {isOutOfStock && (
            <span className="ml-2 inline-block align-middle px-2 py-0.5 rounded-[2px] bg-[#3A3D3B] text-[#FAF9F5] text-[11px] font-medium">
              Tạm hết mẻ
            </span>
          )}
        </button>

        {/* Đường kẻ chấm bi nhà hàng chuẩn mẫu KWEB (........) */}
        <span
          aria-hidden="true"
          className="menu-leader hidden sm:block sm:order-2 min-w-4"
        />

        <div className="order-3 mt-2.5 sm:mt-0 flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
          <span
            className={`price-num font-serif text-[16px] sm:text-[16.5px] font-semibold whitespace-nowrap ${
              isOutOfStock ? 'text-[#6E716D]' : 'text-[#222423]'
            }`}
          >
            {formatVND(product.price)}
          </span>

          {isOutOfStock ? (
            <button
              type="button"
              disabled
              aria-disabled="true"
              aria-label={`${product.name} hiện tạm hết`}
              className="shrink-0 whitespace-nowrap inline-flex items-center gap-1 h-8 px-2.5 rounded-[2px] text-[12.5px] font-medium bg-[#E5E3DC] text-[#6E716D] border border-[#222423]/12 cursor-not-allowed"
            >
              <span>Tạm hết</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              aria-label={`Thêm ${product.name} vào giỏ`}
              className={`btn-step shrink-0 whitespace-nowrap inline-flex items-center gap-1 h-8 px-2.5 rounded-[2px] text-[12.5px] font-medium cursor-pointer border ${
                justAdded
                  ? 'bg-[#B83B2B] text-[#FFFFFF] border-[#B83B2B]'
                  : 'bg-[#F7F5F0] hover:bg-[#283E30] text-[#222423] hover:text-[#FFFFFF] border-[#222423]/20 hover:border-[#283E30]'
              }`}
            >
              {justAdded ? (
                <>
                  <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                  <span>Đã thêm</span>
                </>
              ) : (
                <>
                  <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                  <span>Giỏ{inCartQty > 0 ? ` (${inCartQty})` : ''}</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <p className="order-2 m-0 mt-1 text-[12.5px] sm:text-[13px] leading-[1.5] text-[#6E716D] line-clamp-2 sm:line-clamp-1">
        <span className="font-medium text-[#4A4D4A]">{product.weightOrUnit}</span>
        <span className="mx-1.5 text-[#222423]/35">·</span>
        <span>{product.ingredients || product.description}</span>
      </p>
    </div>
  );
}

export function ProductShowcase({
  categories,
  products,
  usingFallback,
  onSelectProduct,
}: ProductShowcaseProps) {
  const { settings } = useSiteSettings();
  const [selectedCategoryId, setSelectedCategoryId] = useState<number | null>(
    null,
  );
  const menuFooterNote = settings.menuFooterNote.trim();
  const menuFooterHighlight = settings.menuFooterHighlight.trim();
  const hasMenuFooter = menuFooterNote.length > 0 || menuFooterHighlight.length > 0;

  const filteredProducts =
    selectedCategoryId === null
      ? products
      : products.filter((p) => p.categoryId === selectedCategoryId);

  const previewProduct = filteredProducts[0] || products[0];
  const previewOutOfStock = previewProduct ? !previewProduct.isAvailable : false;
  const previewBadge = previewProduct
    ? previewOutOfStock
      ? 'Tạm hết mẻ'
      : previewProduct.badgeText?.trim() || ''
    : '';

  return (
    <section
      id="thuc-don"
      aria-labelledby="menu-heading"
      className="py-16 md:py-24 bg-[#EFECE4]"
    >
      <div className="wrap">
        {/* Đầu mục 2 cột chuẩn KWEB (#menu) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-end mb-8 sm:mb-10">
          <div className="lg:col-span-5">
            <p className="m-0 mb-2.5 inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
              <span>✦</span>
              <span>MENU</span>
            </p>
            <h2
              id="menu-heading"
              className="m-0 font-serif text-[28px] sm:text-[32px] md:text-[42px] leading-[1.15] text-[#222423]"
            >
              {settings.menuTitle.trim() || 'Thực đơn'}
            </h2>
          </div>

          {settings.menuDescription.trim() && (
            <div className="lg:col-span-7">
              <p className="m-0 text-[15px] leading-[1.68] text-[#4A4D4A]">
                {settings.menuDescription}
              </p>
            </div>
          )}
        </div>

        {usingFallback && import.meta.env.VITE_STANDALONE_DEMO !== 'true' && (
          <div
            role="status"
            className="mb-6 px-4 py-3 rounded-[2px] border border-[#D99B26]/45 bg-[#FFFFFF] text-[13.5px] text-[#4A4D4A]"
          >
            Đang hiển thị thực đơn tham khảo nhanh trên trình duyệt — vui lòng
            nhắn Zalo hoặc gọi trực tiếp để bếp báo mẻ nóng còn sẵn trong khung
            giờ này.
          </div>
        )}

        {/* Khung Thực đơn nền trắng trung tâm (kiểu Thực Đơn Tiệc Xuân khi bật Tết) */}
        <div
          className={`relative overflow-hidden rounded-[4px] p-4 sm:p-8 lg:p-10 shadow-xs ${
            settings.tetThemeEnabled
              ? 'bg-[#FFFDF8] border-2 border-[#D4A024]/55'
              : 'bg-[#FFFFFF] border border-[#222423]/10'
          }`}
        >
          {settings.tetThemeEnabled && (
            <>
              <TetCornerOrnamentSvg position="tl" />
              <TetCornerOrnamentSvg position="tr" />
              <TetCornerOrnamentSvg position="bl" />
              <TetCornerOrnamentSvg position="br" />
              <TetBlossomBranchSvg
                variant="mai"
                className="hidden sm:block pointer-events-none absolute top-0 right-0 w-36 h-24 opacity-80"
              />
            </>
          )}
          {/* Hàng nút lọc hình viên thuốc (Pill Tabs) */}
          <div
            role="tablist"
            aria-label="Nhóm thực đơn đặc sản"
            className="flex flex-nowrap sm:flex-wrap items-center gap-2 sm:gap-2.5 -mx-1 px-1 pt-0.5 pb-4 sm:mx-0 sm:px-0 sm:pt-0 sm:pb-6 overflow-x-auto sm:overflow-visible border-b border-[#222423]/10 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategoryId === null}
              onClick={() => setSelectedCategoryId(null)}
              className={`shrink-0 whitespace-nowrap h-9 sm:h-10 px-4 sm:px-5 rounded-full text-[13px] sm:text-[13.5px] font-medium cursor-pointer border transition-colors ${
                selectedCategoryId === null
                  ? 'bg-[#283E30] text-[#FFFFFF] border-[#283E30]'
                  : 'bg-[#FFFFFF] text-[#222423] border-[#222423]/18 hover:border-[#283E30]'
              }`}
            >
              Tất cả món ({products.length})
            </button>

            {categories.map((cat) => {
              const isSelected = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`shrink-0 whitespace-nowrap h-9 sm:h-10 px-4 sm:px-5 rounded-full text-[13px] sm:text-[13.5px] font-medium cursor-pointer border transition-colors ${
                    isSelected
                      ? 'bg-[#283E30] text-[#FFFFFF] border-[#283E30]'
                      : 'bg-[#FFFFFF] text-[#222423] border-[#222423]/18 hover:border-[#283E30]'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>

          {/* Nội dung 2 cột: Trái là Ảnh đại diện nhóm (~38%), Phải là Bảng giá kẻ chấm (~62%) */}
          <div className="pt-5 sm:pt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-5">
              {previewProduct && (
                <AnimatePresence mode="wait">
                  <motion.div
                    key={previewProduct.id}
                    initial={{ opacity: 0, scale: 0.98 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.35, ease: SETTLE_EASE }}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectProduct(previewProduct)}
                      className={`relative block w-full p-0 rounded-[4px] overflow-hidden aspect-[4/3] bg-[#EFECE4] cursor-pointer text-left ${
                        settings.tetThemeEnabled
                          ? 'border-2 border-[#D4A024]/60 shadow-xs'
                          : 'border-0'
                      }`}
                    >
                      <img
                        src={previewProduct.imageUrl}
                        alt={previewProduct.name}
                        className={`photo-zoom w-full h-full object-cover block hover:scale-105 ${
                          previewOutOfStock ? 'opacity-75 grayscale-[25%]' : ''
                        }`}
                      />
                      {previewBadge && (
                        <span
                          className={`absolute top-3 left-3 -rotate-2 px-2.5 py-1 text-[11.5px] font-semibold tracking-tight shadow-xs ${
                            previewOutOfStock
                              ? 'bg-[#3A3D3B] border border-[#3A3D3B] text-[#FAF9F5]'
                              : settings.tetThemeEnabled
                                ? 'bg-[#9E1B1B] border border-[#F4CE6A] text-[#FFF6DF]'
                                : 'bg-[#FFFFFF] border border-[#222423] text-[#222423]'
                          }`}
                        >
                          {previewBadge}
                        </span>
                      )}
                    </button>
                    <div className="mt-2.5 sm:mt-3 flex items-baseline justify-between gap-3 text-[12.5px] sm:text-[13px] text-[#6E716D]">
                      <span className="font-medium text-[#222423] min-w-0">
                        {previewProduct.name}
                      </span>
                      <span className="price-num shrink-0 whitespace-nowrap">
                        {previewProduct.weightOrUnit}
                      </span>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}
            </div>

            <div className="lg:col-span-7">
              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedCategoryId ?? 'all'}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25, ease: SETTLE_EASE }}
                >
                  {filteredProducts.map((product) => (
                    <MenuPriceRow
                      key={product.id}
                      product={product}
                      onSelectProduct={onSelectProduct}
                    />
                  ))}
                </motion.div>
              </AnimatePresence>
            </div>
          </div>

          {/* Dòng ghi chú chân bảng thực đơn (tự ẩn khi chủ quán xóa trống cả 2 dòng) */}
          {hasMenuFooter && (
            <div
              className={`mt-6 sm:mt-8 pt-4 border-t text-[12.5px] sm:text-[13px] leading-[1.55] text-[#6E716D] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                settings.tetThemeEnabled
                  ? 'border-[#D4A024]/35'
                  : 'border-[#222423]/10'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {settings.tetThemeEnabled && (
                  <BanhChungSvg className="w-8 h-8 shrink-0 hidden sm:block" />
                )}
                {menuFooterNote ? <span>{menuFooterNote}</span> : <span />}
              </div>
              {menuFooterHighlight && (
                <span className="font-medium text-[#283E30] sm:shrink-0">
                  {menuFooterHighlight}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
