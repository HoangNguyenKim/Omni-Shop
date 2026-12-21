import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useCart } from '../context/CartContext';
import type { Product } from '../types/shop';
import { formatVND } from '../utils/format';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
}

const MODAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function ProductDetailModal({
  product,
  onClose,
}: ProductDetailModalProps) {
  const { addItem, openDrawer } = useCart();
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [product, onClose]);

  const handleAddAndOpenCart = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!product || !product.isAvailable) return;
    addItem(product, quantity, e.currentTarget);
    onClose();
    window.setTimeout(() => openDrawer(), 220);
  };

  const isOutOfStock = product ? !product.isAvailable : false;
  const badgeLabel = product
    ? isOutOfStock
      ? 'Tạm hết mẻ'
      : product.badgeText?.trim() || ''
    : '';
  const modalImageSrc = product
    ? product.detailImageUrl?.trim() || product.imageUrl
    : '';

  return (
    <AnimatePresence>
      {product && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="detail-modal-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#231F20]/55"
          />

          <motion.div
            initial={{ opacity: 0, y: 28, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.98 }}
            transition={{ duration: 0.3, ease: MODAL_EASE }}
            className="relative z-10 w-full max-w-3xl max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-t-[10px] sm:rounded-[8px] bg-[#FAF7F2] border border-[#231F20]/16 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng cửa sổ chi tiết món"
              className="absolute top-3 right-3 sm:top-4 sm:right-4 z-20 w-9 h-9 sm:w-10 sm:h-10 rounded-[4px] bg-[#FAF7F2]/95 border border-[#231F20]/18 text-[#231F20] shadow-xs flex items-center justify-center cursor-pointer hover:bg-[#F2ECE1]"
            >
              <X className="w-5 h-5" strokeWidth={1.9} />
            </button>

            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="relative md:col-span-5 bg-[#F2ECE1] border-b md:border-b-0 md:border-r border-[#231F20]/12 overflow-hidden">
                <motion.img
                  initial={{ scale: 1.06 }}
                  animate={{ scale: 1 }}
                  transition={{ duration: 0.55, ease: MODAL_EASE }}
                  src={modalImageSrc}
                  alt={product.name}
                  className={`w-full h-52 sm:h-64 md:h-full md:min-h-[320px] object-cover block ${
                    isOutOfStock ? 'opacity-75 grayscale-[25%]' : ''
                  }`}
                />
                {badgeLabel && (
                  <span
                    className={`absolute top-3 left-3 -rotate-2 px-2.5 py-1 text-[11.5px] font-semibold tracking-tight shadow-xs ${
                      isOutOfStock
                        ? 'bg-[#3A3D3B] border border-[#3A3D3B] text-[#FAF9F5]'
                        : 'bg-[#FFFFFF] border border-[#222423] text-[#222423]'
                    }`}
                  >
                    {badgeLabel}
                  </span>
                )}
              </div>

              <div className="md:col-span-7 p-4 sm:p-8 flex flex-col justify-between min-w-0">
                <div>
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-[#6A615B] mb-2 md:pr-12">
                    <span className="font-medium text-[#283E30]">
                      {product.weightOrUnit}
                    </span>
                    {badgeLabel && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            isOutOfStock
                              ? 'font-medium text-[#6A615B]'
                              : 'font-medium text-[#283E30]'
                          }
                        >
                          {badgeLabel}
                        </span>
                      </>
                    )}
                    {product.isFeatured && !isOutOfStock && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Món khách đặt nhiều</span>
                      </>
                    )}
                  </div>

                  <h2
                    id="detail-modal-title"
                    className="m-0 font-serif text-[23px] sm:text-[28px] lg:text-[30px] leading-[1.2] text-[#231F20] md:pr-12"
                  >
                    {product.name}
                  </h2>

                  <p className="mt-2 mb-0 price-num text-[20px] sm:text-[22px] font-semibold text-[#B83B2B]">
                    {formatVND(product.price)}
                  </p>

                  <p className="mt-3.5 sm:mt-4 mb-0 text-[15px] sm:text-[15.5px] leading-[1.62] text-[#4A433F]">
                    {product.description}
                  </p>

                  <dl className="mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-[#231F20]/12 space-y-3 sm:space-y-3.5 m-0 text-[14px] sm:text-[14.5px]">
                    {product.ingredients && (
                      <div>
                        <dt className="font-semibold text-[#231F20]">
                          Thành phần nguyên liệu
                        </dt>
                        <dd className="m-0 mt-0.5 text-[#4A433F] leading-[1.55]">
                          {product.ingredients}
                        </dd>
                      </div>
                    )}

                    {product.cookingGuide && (
                      <div>
                        <dt className="font-semibold text-[#231F20]">
                          Cách chế biến / hấp nóng tại nhà
                        </dt>
                        <dd className="m-0 mt-0.5 text-[#4A433F] leading-[1.55]">
                          {product.cookingGuide}
                        </dd>
                      </div>
                    )}

                    {product.dippingNote && (
                      <div>
                        <dt className="font-semibold text-[#231F20]">
                          Gợi ý nước chấm ăn kèm
                        </dt>
                        <dd className="m-0 mt-0.5 text-[#4A433F] leading-[1.55]">
                          {product.dippingNote}
                        </dd>
                      </div>
                    )}

                    {product.storageNote && (
                      <div>
                        <dt className="font-semibold text-[#231F20]">
                          Bảo quản giữ vị
                        </dt>
                        <dd className="m-0 mt-0.5 text-[#4A433F] leading-[1.55]">
                          {product.storageNote}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="mt-6 sm:mt-7 pt-4 sm:pt-5 border-t border-[#231F20]/12 flex flex-col sm:flex-row md:flex-col lg:flex-row items-stretch sm:items-center md:items-stretch lg:items-center gap-3">
                  {isOutOfStock ? (
                    <button
                      type="button"
                      disabled
                      aria-disabled="true"
                      className="flex-1 inline-flex items-center justify-center gap-2 h-11 sm:h-12 px-4 sm:px-5 rounded-[4px] bg-[#E5E3DC] border border-[#231F20]/14 text-[#6A615B] text-[14.5px] sm:text-[15px] font-medium cursor-not-allowed"
                    >
                      <span className="whitespace-nowrap">
                        Tạm hết mẻ hôm nay
                      </span>
                    </button>
                  ) : (
                    <>
                      <div className="inline-flex items-center justify-between border border-[#231F20]/20 rounded-[4px] bg-[#FDFBF7] h-11 sm:h-12 px-2">
                        <button
                          type="button"
                          onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                          aria-label="Giảm số lượng"
                          className="w-9 h-9 flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1] rounded-[3px]"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <motion.span
                          key={quantity}
                          initial={{ scale: 0.8, opacity: 0.6 }}
                          animate={{ scale: 1, opacity: 1 }}
                          className="price-num min-w-[36px] text-center text-[16px] font-semibold text-[#231F20]"
                        >
                          {quantity}
                        </motion.span>
                        <button
                          type="button"
                          onClick={() =>
                            setQuantity((q) => Math.min(99, q + 1))
                          }
                          aria-label="Tăng số lượng"
                          className="w-9 h-9 flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1] rounded-[3px]"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleAddAndOpenCart}
                        className="btn-step flex-1 inline-flex items-center justify-center gap-2 h-11 sm:h-12 px-4 sm:px-5 rounded-[4px] bg-[#B83B2B] hover:bg-[#9A2E20] text-[#FAF7F2] text-[14.5px] sm:text-[15px] font-medium cursor-pointer"
                      >
                        <ShoppingBag
                          className="w-[18px] h-[18px] shrink-0"
                          strokeWidth={1.9}
                        />
                        <span className="price-num whitespace-nowrap">
                          Thêm vào giỏ — {formatVND(product.price * quantity)}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
