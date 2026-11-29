import { motion } from 'framer-motion';
import { Check, Plus } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '../context/CartContext';
import { RIBBON_LABELS } from '../data/fallbackCatalog';
import type { Product } from '../types/shop';
import { formatVND } from '../utils/format';

interface SignatureShowcaseProps {
  products: Product[];
  loading: boolean;
  onSelectProduct: (product: Product) => void;
}

const SETTLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function SignatureItemCard({
  product,
  index,
  onSelectProduct,
}: {
  product: Product;
  index: number;
  onSelectProduct: (product: Product) => void;
}) {
  const { addItem, items } = useCart();
  const [added, setAdded] = useState(false);
  const inCartQty =
    items.find((entry) => entry.product.id === product.id)?.quantity ?? 0;

  const isOutOfStock = !product.isAvailable;
  const badgeLabel = isOutOfStock
    ? 'Tạm hết mẻ'
    : product.badgeText?.trim() || RIBBON_LABELS[product.slug] || 'Mẻ mới';

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    addItem(product, 1, e.currentTarget);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1100);
  };

  return (
    <motion.article
      initial={{ opacity: 0, y: 22 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      transition={{
        duration: 0.52,
        delay: (index % 3) * 0.08,
        ease: SETTLE_EASE,
      }}
      className="card-lift group bg-[#FAF9F5] border border-[#222423]/10 rounded-[2px] overflow-hidden flex flex-col justify-between"
    >
      <div>
        {/* Khung ảnh kèm nhãn nghiêng góc trái trên chuẩn mẫu KWEB Signature */}
        <button
          type="button"
          onClick={() => onSelectProduct(product)}
          aria-label={`Xem chi tiết ${product.name}`}
          className="relative block w-full p-0 border-0 bg-[#E6E2D8] aspect-[16/10] overflow-hidden cursor-pointer text-left"
        >
          <img
            src={product.imageUrl}
            alt={product.name}
            loading="lazy"
            className={`photo-zoom w-full h-full object-cover block ${
              isOutOfStock ? 'opacity-75 grayscale-[25%]' : ''
            }`}
          />

          <span
            className={`absolute top-3 left-3 -rotate-3 px-2.5 py-1 text-[11.5px] font-semibold tracking-tight shadow-xs ${
              isOutOfStock
                ? 'bg-[#3A3D3B] border border-[#3A3D3B] text-[#FAF9F5]'
                : 'bg-[#FFFFFF] border border-[#222423] text-[#222423]'
            }`}
          >
            {badgeLabel}
          </span>
        </button>

        <div className="px-4 pt-4 pb-3 sm:px-6 sm:pt-6 sm:pb-4">
          <div className="flex items-baseline justify-between gap-2 mb-1.5">
            <h3 className="m-0 font-serif text-[19.5px] sm:text-[21px] leading-[1.28] text-[#222423]">
              <button
                type="button"
                onClick={() => onSelectProduct(product)}
                className="text-left bg-transparent border-0 p-0 font-inherit text-inherit cursor-pointer group-hover:text-[#283E30] transition-colors"
              >
                {product.name}
              </button>
            </h3>
          </div>

          <p className="m-0 mb-2 text-[12.5px] font-medium text-[#6E716D]">
            Quy cách: {product.weightOrUnit}
            {inCartQty > 0 ? ` · Đã chọn ${inCartQty}` : ''}
          </p>

          <p className="m-0 text-[14px] sm:text-[14.5px] leading-[1.6] text-[#4A4D4A] line-clamp-2">
            {product.description}
          </p>
        </div>
      </div>

      {/* Chân thẻ: Pill giá tiền có chấm tròn chuẩn KWEB + Nút Thêm giỏ */}
      <div className="px-4 pb-5 pt-2 sm:px-6 sm:pb-6 flex items-center justify-between gap-2 sm:gap-3">
        <span className="price-num shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 sm:gap-2 h-9 px-3 sm:px-3.5 rounded-full border border-[#222423]/45 bg-[#FFFFFF] text-[13.5px] sm:text-[14px] font-semibold text-[#222423]">
          <span
            aria-hidden="true"
            className="w-2 h-2 rounded-full border border-[#222423]/65 shrink-0"
          />
          <span>{formatVND(product.price)}</span>
        </span>

        {isOutOfStock ? (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-[2px] bg-[#E5E3DC] text-[#6E716D] text-[13px] sm:text-[13.5px] font-medium cursor-not-allowed border border-[#222423]/12"
          >
            <span>Tạm hết</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={handleAdd}
            className={`btn-step shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 rounded-[2px] text-[13px] sm:text-[13.5px] font-medium cursor-pointer border-0 ${
              added
                ? 'bg-[#B83B2B] text-[#FFFFFF]'
                : 'bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF]'
            }`}
          >
            {added ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                <span>Đã thêm</span>
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                <span>Thêm giỏ</span>
              </>
            )}
          </button>
        )}
      </div>
    </motion.article>
  );
}

export function SignatureShowcase({
  products,
  loading,
  onSelectProduct,
}: SignatureShowcaseProps) {
  const featured = products.filter((p) => p.isFeatured);
  const nonFeatured = products.filter((p) => !p.isFeatured);
  const signatureItems = [...featured, ...nonFeatured].slice(0, 6);

  return (
    <section
      id="signature"
      aria-labelledby="signature-heading"
      className="py-16 md:py-24 bg-[#EFECE4]"
    >
      <div className="wrap">
        {/* Header 2 cột chuẩn KWEB (#signature) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-end mb-10 sm:mb-12">
          <div className="lg:col-span-6">
            <p className="m-0 mb-2.5 inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
              <span>✦</span>
              <span>SIGNATURE</span>
            </p>
            <h2
              id="signature-heading"
              className="m-0 font-serif text-[28px] sm:text-[32px] md:text-[42px] leading-[1.15] text-[#222423]"
            >
              Sáu món
              <br />
              nên thử trước
            </h2>
          </div>

          <div className="lg:col-span-6">
            <p className="m-0 text-[15px] leading-[1.68] text-[#4A4D4A] max-w-[50ch]">
              Những món khách mới và khách quen đặt lặp lại nhiều nhất. Mẻ giò
              lụa sáng và hộp nem tôm cuốn tươi thường hết sớm, bạn có thể bấm
              vào ảnh để xem cách chế biến hoặc thêm thẳng vào giỏ.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="bg-[#FAF9F5] border border-[#222423]/10 p-4 space-y-3"
              >
                <div className="aspect-[16/10] bg-[#E2DEC9]/60 animate-pulse" />
                <div className="h-6 w-2/3 bg-[#E2DEC9]/60 animate-pulse" />
                <div className="h-4 w-full bg-[#E2DEC9]/60 animate-pulse" />
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {signatureItems.map((product, index) => (
              <SignatureItemCard
                key={product.id}
                product={product}
                index={index}
                onSelectProduct={onSelectProduct}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
