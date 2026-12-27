import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  MapPin,
  Phone,
  User,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { formatVND } from '../utils/format';
import type { CompletedOrderModalData } from './CartDrawer';

interface OrderSuccessModalProps {
  data: CompletedOrderModalData | null;
  onClose: () => void;
}

const MODAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function OrderSuccessModal({ data, onClose }: OrderSuccessModalProps) {
  const { settings } = useSiteSettings();
  const isTet = settings.tetThemeEnabled;
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (!data) {
      setCopiedCode(false);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [data, onClose]);

  const handleCopyOrderCode = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.order.orderCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = data.order.orderCode;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 1800);
    }
  };

  const isTransfer = data?.paymentMethod === 'TRANSFER';

  return (
    <AnimatePresence>
      {data && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="order-success-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#231F20]/60"
          />

          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.98 }}
            transition={{ duration: 0.28, ease: MODAL_EASE }}
            className="relative z-10 w-full max-w-lg max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-[8px] bg-[#FAF7F2] border border-[#231F20]/18 p-4 sm:p-7 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng thông báo đơn hàng"
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 w-9 h-9 rounded-[4px] border border-[#231F20]/15 bg-[#FDFBF7] flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1]"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Tiêu đề xác nhận */}
            <div className="flex items-start sm:items-center gap-3 mb-4 pr-11">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-[6px] bg-[#283E30]/12 text-[#283E30] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <p className="m-0 text-[12.5px] sm:text-[13px] font-medium text-[#283E30]">
                  Đặt hàng thành công
                </p>
                <h2
                  id="order-success-title"
                  className="m-0 font-serif text-[19px] sm:text-[23px] leading-[1.25] text-[#231F20] break-words"
                >
                  Xác nhận đơn hàng
                </h2>
              </div>
            </div>

            {/* Mã đơn hàng */}
            <div className="mb-3.5 px-3.5 py-2.5 rounded-[6px] bg-[#FFFFFF] border border-[#231F20]/12 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="block text-[11.5px] text-[#6A615B]">Mã đơn hàng</span>
                <span className="price-num text-[14.5px] font-bold text-[#231F20] tracking-[0.02em]">
                  {data.order.orderCode}
                </span>
              </div>
              <button
                type="button"
                onClick={handleCopyOrderCode}
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-[4px] border border-[#231F20]/16 bg-[#FAF7F2] hover:bg-[#F2ECE1] text-[12px] font-semibold text-[#231F20] cursor-pointer shrink-0"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#283E30]" />
                    <span>Đã chép</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Sao chép mã</span>
                  </>
                )}
              </button>
            </div>

            {/* Tóm tắt món đã đặt */}
            <div className="bg-[#F2ECE1] p-3.5 sm:p-4 rounded-[6px] border border-[#283E30]/20 space-y-3">
              <div className="p-3 rounded-[5px] bg-[#FFFFFF] border border-[#231F20]/10 space-y-2 text-[13.5px] text-[#231F20]">
                {data.order.items.map((item) => (
                  <div
                    key={`${item.productId}-${item.id}`}
                    className="flex items-baseline justify-between gap-2"
                  >
                    <span className="min-w-0 truncate">
                      {item.productName}{' '}
                      <strong className="text-[#283E30]">× {item.quantity}</strong>
                    </span>
                    <span className="price-num font-medium shrink-0">
                      {formatVND(item.subTotal)}
                    </span>
                  </div>
                ))}
                <div className="pt-2 border-t border-[#231F20]/10 flex items-baseline justify-between gap-2 font-semibold">
                  <span>Tổng thanh toán</span>
                  <span
                    className={`price-num text-[16px] ${
                      isTet ? 'text-[#9E1B1B]' : 'text-[#B83B2B]'
                    }`}
                  >
                    {formatVND(data.order.totalAmount)}
                  </span>
                </div>
              </div>

              {/* Thông tin nhận hàng & thanh toán */}
              <div className="p-3 rounded-[5px] bg-[#FFFFFF] border border-[#231F20]/10 space-y-1.5 text-[13px] text-[#4A433F]">
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-[#6A615B] shrink-0" />
                  <span className="font-medium text-[#231F20]">
                    {data.order.customerName}
                  </span>
                  <span>·</span>
                  <span className="price-num font-medium text-[#231F20]">
                    {data.order.customerPhone}
                  </span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 mt-0.5 text-[#6A615B] shrink-0" />
                  <span>{data.order.shippingAddress}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CreditCard className="w-3.5 h-3.5 text-[#6A615B] shrink-0" />
                  <span>
                    Thanh toán:{' '}
                    <strong className="text-[#231F20]">
                      {isTransfer
                        ? 'Chuyển khoản ngân hàng'
                        : 'Tiền mặt khi nhận hàng (COD)'}
                    </strong>
                  </span>
                </div>
              </div>

              {/* Thông báo trạng thái xử lý */}
              <div className="p-3 rounded-[5px] bg-[#FFFFFF] border border-[#231F20]/12 text-[13px] leading-[1.55] text-[#231F20]">
                {isTransfer ? (
                  <>
                    Đơn hàng đã được ghi nhận. Khi chuyển khoản, vui lòng ghi nội dung{' '}
                    <strong className="price-num text-[#9E1B1B]">
                      {data.order.orderCode}
                    </strong>{' '}
                    — bếp sẽ xác nhận thanh toán và gọi báo giờ giao qua số{' '}
                    <strong className="price-num">{data.order.customerPhone}</strong>.
                  </>
                ) : (
                  <>
                    Đơn hàng của bạn đã được chuyển thẳng tới bếp{' '}
                    <strong>{settings.brandName}</strong>. Bếp sẽ gọi xác nhận qua số{' '}
                    <strong className="price-num">{data.order.customerPhone}</strong>{' '}
                    trước khi giao món.
                  </>
                )}
              </div>
            </div>

            {/* Hotline hỗ trợ nhanh */}
            <div className="mt-3.5 flex items-center justify-center gap-1.5 text-[12.5px] text-[#6A615B]">
              <Phone className="w-3.5 h-3.5 text-[#9E1B1B]" />
              <span>Cần thay đổi đơn? Gọi bếp ngay:</span>
              <a
                href={`tel:${settings.hotline.replace(/\s+/g, '')}`}
                className="price-num font-semibold text-[#231F20] hover:text-[#9E1B1B] no-underline"
              >
                {settings.hotline}
              </a>
            </div>

            {/* Nút đóng */}
            <div className="mt-4 sm:mt-5">
              <button
                type="button"
                onClick={onClose}
                className={`btn-step w-full h-11 px-4 rounded-[4px] text-[#FAF7F2] text-[14.5px] font-semibold cursor-pointer border-0 ${
                  isTet
                    ? 'bg-[#9E1B1B] hover:bg-[#7D1313]'
                    : 'bg-[#B83B2B] hover:bg-[#9A2E20]'
                }`}
              >
                Hoàn tất &amp; Tiếp tục mua sắm
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
