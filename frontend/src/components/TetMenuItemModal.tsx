import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, Check, Minus, Plus, ShoppingBag, Sparkles, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { CartActionResult } from '../context/CartContext';
import type { TetMenuItem, TetMenuVariant } from '../data/tetMenuMockData';
import { formatVND } from '../utils/format';

interface TetMenuItemModalProps {
  item: TetMenuItem | null;
  onClose: () => void;
  onAddToCart: (
    item: TetMenuItem,
    variant: TetMenuVariant,
    quantity: number,
    note: string,
    sourceEl?: HTMLElement | null,
  ) => CartActionResult;
}

const MODAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function TetMenuItemModal({
  item,
  onClose,
  onAddToCart,
}: TetMenuItemModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState('');
  const [justAdded, setJustAdded] = useState(false);
  const [addWarning, setAddWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    const firstAvailable =
      item.variants.find((v) => v.inStock) ?? item.variants[0];
    setSelectedVariantId(firstAvailable?.id ?? '');
    setQuantity(1);
    setNote('');
    setJustAdded(false);
    setAddWarning(null);
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [item, onClose]);

  const activeVariant =
    item?.variants.find((v) => v.id === selectedVariantId) ??
    item?.variants[0] ??
    null;

  const isAvailable = Boolean(item?.inStock && activeVariant?.inStock);
  const totalPrice = (activeVariant?.price ?? 0) * quantity;

  const handleAdd = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (!item || !activeVariant || !isAvailable) return;
    const result = onAddToCart(
      item,
      activeVariant,
      quantity,
      note.trim(),
      e.currentTarget,
    );
    if (!result.ok) {
      setAddWarning(result.warning ?? 'Không thể thêm món vào giỏ hàng.');
      return;
    }
    setAddWarning(result.warning ?? null);
    setJustAdded(true);
    window.setTimeout(() => {
      setJustAdded(false);
    }, 1100);
  };

  return (
    <AnimatePresence>
      {item && activeVariant && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tet-dish-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-5"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#1A1614]/60 backdrop-blur-[2px]"
          />

          {/* Modal dọc thanh lịch chuẩn Vy Food (max-w-[585px]), giữ nền giấy dó ấm */}
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 14 }}
            transition={{ duration: 0.26, ease: MODAL_EASE }}
            className="relative z-10 w-full sm:max-w-[585px] max-h-[94dvh] sm:max-h-[calc(100dvh-48px)] rounded-t-[14px] sm:rounded-[8px] bg-[#FAF9F5] border border-[#222423]/14 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Nút đóng tròn xoay nhẹ kiểu Vy Food */}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng chi tiết món ăn"
              className="group absolute top-3 right-3 z-20 w-9 h-9 rounded-full bg-[#181615]/55 hover:bg-[#181615]/75 text-[#FFFFFF] border border-[#FFFFFF]/25 flex items-center justify-center cursor-pointer transition-colors"
            >
              <X
                className="w-4.5 h-4.5 transition-transform duration-300 group-hover:rotate-90"
                strokeWidth={2.2}
              />
            </button>

            {/* Phần thân cuộn được */}
            <div className="flex-1 overflow-y-auto">
              {/* Ảnh đầu modal full-bleed chuẩn Vy Food */}
              <div className="relative w-full aspect-[16/10] max-h-[290px] bg-[#EFECE4] overflow-hidden">
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  decoding="async"
                  className={`w-full h-full object-cover block ${
                    !isAvailable ? 'opacity-70 grayscale-[30%]' : ''
                  }`}
                />

                {/* Badge Tết bo góc giọt nước kiểu Vy Food (tiết chế) */}
                {(item.tetBadge || !item.inStock) && (
                  <span
                    className={`absolute top-3 left-3 inline-flex items-center gap-1 px-3 py-1 rounded-[20px_20px_20px_0px] text-[11.5px] font-semibold shadow-xs ${
                      !item.inStock
                        ? 'bg-[#3A3D3B] text-[#FAF9F5]'
                        : 'bg-[#9E1B1B] text-[#FFF8E7] border border-[#E5B84B]/80'
                    }`}
                  >
                    {item.inStock && (
                      <Sparkles className="w-3 h-3 text-[#F4CE6A] shrink-0" />
                    )}
                    <span>{!item.inStock ? 'Tạm hết mẻ' : item.tetBadge}</span>
                  </span>
                )}
              </div>

              {/* Nội dung chi tiết (.modal-body) */}
              <div className="p-4 sm:p-6 space-y-4">
                {/* Danh mục + Trạng thái còn hàng */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11.5px] uppercase tracking-[0.12em] font-semibold text-[#6E716D]">
                    {item.categoryLabel}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold border ${
                      isAvailable
                        ? 'bg-[#283E30]/10 border-[#283E30]/20 text-[#283E30]'
                        : 'bg-[#B83B2B]/10 border-[#B83B2B]/25 text-[#9E1B1B]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isAvailable ? 'bg-[#283E30]' : 'bg-[#9E1B1B]'
                      }`}
                    />
                    <span>
                      {isAvailable
                        ? 'Còn hàng · Mẻ mới hôm nay'
                        : 'Tạm hết mẻ hôm nay'}
                    </span>
                  </span>
                </div>

                {/* Tên món + Hàng điều khiển Giá & Số lượng chuẩn Vy Food (.product-control) */}
                <div>
                  <h2
                    id="tet-dish-modal-title"
                    className="m-0 font-serif text-[21px] sm:text-[24px] font-semibold leading-[1.25] text-[#222423]"
                  >
                    {item.name}
                  </h2>

                  <div className="mt-2.5 flex items-center justify-between gap-3">
                    <span className="price-num font-serif text-[20px] sm:text-[22px] font-bold text-[#9E1B1B]">
                      {formatVND(activeVariant.price)}
                    </span>

                    {/* Bộ tăng giảm - 1 + giống .buttons_added của Vy Food */}
                    <div
                      className={`inline-flex items-center rounded-[5px] border border-[#222423]/16 bg-[#FFFFFF] overflow-hidden ${
                        !isAvailable ? 'opacity-50 pointer-events-none' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Giảm số lượng"
                        className="w-8 h-8 flex items-center justify-center bg-[#FAF9F5] hover:bg-[#EFECE4] text-[#222423] border-0 border-r border-[#222423]/12 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="price-num min-w-[36px] text-center text-[14.5px] font-semibold text-[#222423]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(50, q + 1))}
                        aria-label="Tăng số lượng"
                        className="w-8 h-8 flex items-center justify-center bg-[#FAF9F5] hover:bg-[#EFECE4] text-[#222423] border-0 border-l border-[#222423]/12 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Mô tả món */}
                <p className="m-0 text-[14px] sm:text-[14.5px] leading-[1.62] text-[#4A4D4A]">
                  {item.fullDesc}
                </p>

                {/* Chọn Quy cách / Size */}
                <div className="space-y-2">
                  <p className="m-0 text-[12px] uppercase tracking-[0.1em] font-semibold text-[#222423]">
                    Quy cách / Kích cỡ
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {item.variants.map((variant) => {
                      const selected = variant.id === activeVariant.id;
                      return (
                        <button
                          key={variant.id}
                          type="button"
                          onClick={() => setSelectedVariantId(variant.id)}
                          aria-pressed={selected}
                          className={`text-left p-3 rounded-[6px] border transition-all cursor-pointer ${
                            selected
                              ? 'bg-[#FFFDF8] border-[#9E1B1B] ring-1 ring-[#9E1B1B]/25 shadow-2xs'
                              : 'bg-[#FFFFFF] border-[#222423]/12 hover:border-[#9E1B1B]/45'
                          } ${!variant.inStock ? 'opacity-65' : ''}`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[13.5px] font-semibold ${
                                selected ? 'text-[#9E1B1B]' : 'text-[#222423]'
                              }`}
                            >
                              {variant.label}
                            </span>
                            <span className="price-num text-[13px] font-semibold text-[#222423]">
                              {formatVND(variant.price)}
                            </span>
                          </div>
                          {variant.note && (
                            <p className="m-0 mt-0.5 text-[11.5px] text-[#6E716D] leading-snug">
                              {variant.note}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Nguyên liệu & Gợi ý dùng gọn */}
                <div className="p-3 rounded-[6px] bg-[#FFFFFF] border border-[#222423]/10 text-[13px] space-y-1.5">
                  <p className="m-0 text-[#4A4D4A]">
                    <strong className="text-[#222423]">Thành phần:</strong>{' '}
                    {item.ingredients}
                  </p>
                  <p className="m-0 text-[#4A4D4A]">
                    <strong className="text-[#222423]">Gợi ý dùng:</strong>{' '}
                    {item.servingNote}
                  </p>
                </div>

                {/* Ô Ghi chú riêng cho món chuẩn Vy Food (.notebox) */}
                <div className="pt-1 border-t border-[#222423]/10">
                  <label
                    htmlFor="tet-dish-note"
                    className="block text-[12px] uppercase tracking-[0.1em] font-semibold text-[#6E716D] mb-1.5"
                  >
                    Ghi chú cho món này
                  </label>
                  <textarea
                    id="tet-dish-note"
                    rows={2}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Nhập thông tin cần lưu ý (VD: cắt lát sẵn, ít cay, chia 2 túi biếu...)"
                    className="w-full p-3 rounded-[6px] border border-[#222423]/14 bg-[#FFFFFF] focus:border-[#9E1B1B] text-[13.5px] text-[#222423] placeholder:text-[#6E716D]/80 outline-none resize-none transition-colors"
                  />
                </div>
              </div>
            </div>

            {/* Chân Modal dính đáy chuẩn Vy Food (.modal-footer): Cảnh báo giới hạn + Thành tiền + Nút pill Thêm vào giỏ hàng */}
            <div className="bg-[#FFFFFF] border-t border-[#222423]/10 shrink-0">
              {addWarning && (
                <div
                  role="alert"
                  className="px-4 sm:px-6 pt-3 text-[12.5px] text-[#9E1B1B] flex items-start gap-1.5"
                >
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{addWarning}</span>
                </div>
              )}
              <div className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="block text-[11.5px] text-[#6E716D]">
                    Thành tiền
                  </span>
                  <span className="price-num font-serif text-[19px] sm:text-[21px] font-bold text-[#9E1B1B] whitespace-nowrap">
                    {formatVND(totalPrice)}
                  </span>
                </div>

                {!isAvailable ? (
                  <button
                    type="button"
                    disabled
                    className="h-10 px-5 rounded-full bg-[#EAE7DF] border border-[#222423]/18 text-[#3A3D3B] text-[13.5px] font-semibold cursor-not-allowed"
                  >
                    Tạm hết mẻ
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleAdd}
                    className={`btn-step h-10 sm:h-11 px-5 sm:px-6 rounded-full text-[13.5px] sm:text-[14px] font-semibold inline-flex items-center justify-center gap-2 border cursor-pointer transition-colors shrink-0 ${
                      justAdded
                        ? 'bg-[#283E30] border-[#283E30] text-[#FFFFFF]'
                        : 'bg-[#9E1B1B] hover:bg-[#7D1313] border-[#E5B84B]/60 text-[#FFF9EC]'
                    }`}
                  >
                    {justAdded ? (
                      <>
                        <Check className="w-4 h-4 shrink-0" strokeWidth={2.4} />
                        <span>Đã thêm vào giỏ hàng</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={2} />
                        <span>Thêm vào giỏ hàng</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
