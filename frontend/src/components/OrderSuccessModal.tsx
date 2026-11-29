import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  getDynamicContactUrl,
  useSiteSettings,
} from '../context/SiteSettingsContext';
import { formatVND } from '../utils/format';
import type { CompletedOrderModalData } from './CartDrawer';

interface OrderSuccessModalProps {
  data: CompletedOrderModalData | null;
  onClose: () => void;
}

const MODAL_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function OrderSuccessModal({ data, onClose }: OrderSuccessModalProps) {
  const { settings } = useSiteSettings();
  const [copiedAgain, setCopiedAgain] = useState(false);
  const [redirectTriggered, setRedirectTriggered] = useState(false);
  const openedOrderCodeRef = useRef<string | null>(null);

  const isDirectOrder = data?.order.contactChannel === 'DIRECT';
  const zaloUrl = getDynamicContactUrl('ZALO', settings);
  const facebookUrl = getDynamicContactUrl('FACEBOOK', settings);
  const redirectUrl =
    data?.order.contactChannel === 'FACEBOOK' ? facebookUrl : zaloUrl;

  useEffect(() => {
    if (!data) {
      setCopiedAgain(false);
      setRedirectTriggered(false);
      openedOrderCodeRef.current = null;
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

  useEffect(() => {
    if (!data || data.order.contactChannel === 'DIRECT') return;
    if (openedOrderCodeRef.current === data.order.orderCode) return;

    const targetUrl =
      data.order.contactChannel === 'FACEBOOK'
        ? getDynamicContactUrl('FACEBOOK', settings)
        : getDynamicContactUrl('ZALO', settings);
    const timer = window.setTimeout(() => {
      openedOrderCodeRef.current = data.order.orderCode;
      setRedirectTriggered(true);
      window.open(targetUrl, '_blank', 'noopener,noreferrer');
    }, 1500);

    return () => {
      window.clearTimeout(timer);
    };
  }, [data, settings.zaloPhone, settings.hotline, settings.fbPageId]);

  const handleCopyAgain = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.clipboardText);
      setCopiedAgain(true);
      window.setTimeout(() => setCopiedAgain(false), 1800);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = data.clipboardText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedAgain(true);
      window.setTimeout(() => setCopiedAgain(false), 1800);
    }
  };

  const channelLabel =
    data?.order.contactChannel === 'ZALO' ? 'Zalo' : 'Facebook Messenger';
  const isCopied = Boolean(data?.copiedAutomatically || copiedAgain);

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
            className="relative z-10 w-full max-w-lg max-h-[90dvh] overflow-y-auto overflow-x-hidden rounded-[8px] bg-[#FAF7F2] border border-[#231F20]/18 p-4 sm:p-8 shadow-2xl"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng thông báo đơn hàng"
              className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 w-9 h-9 rounded-[4px] border border-[#231F20]/15 bg-[#FDFBF7] flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1]"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-start sm:items-center gap-2.5 sm:gap-3 mb-4 pr-11">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-[4px] bg-[#283E30]/12 text-[#283E30] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2} />
              </div>
              <div className="min-w-0">
                <p className="m-0 text-[12.5px] sm:text-[13px] font-medium text-[#283E30]">
                  Đã ghi nhận thông tin đặt món
                </p>
                <h2
                  id="order-success-title"
                  className="m-0 font-serif text-[18.5px] sm:text-[23px] leading-[1.25] text-[#231F20] break-words"
                >
                  Phiếu đặt món của bạn
                </h2>
              </div>
            </div>

            <div className="bg-[#F2ECE1] p-3.5 sm:p-4 rounded-[6px] border border-[#283E30]/25 space-y-2.5">
              <p className="m-0 text-[14px] sm:text-[15px] font-semibold text-[#283E30]">
                {isDirectOrder
                  ? '✅ Đã ghi nhận thông tin đặt món thành công!'
                  : isCopied
                    ? '✅ Đã sao chép sẵn thông tin đặt món vào máy của bạn!'
                    : 'Đã tổng hợp xong thông tin đặt món — hãy bấm "Copy lại thông tin" bên dưới:'}
              </p>

              {/* Bảng tóm tắt món đã đặt */}
              <div className="p-3 rounded-[5px] bg-[#FFFFFF] border border-[#231F20]/10 space-y-1.5 text-[13px] text-[#231F20]">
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
                <div className="pt-1.5 border-t border-[#231F20]/10 flex items-baseline justify-between gap-2 font-semibold">
                  <span>Tổng tạm tính</span>
                  <span className="price-num text-[15px] text-[#B83B2B]">
                    {formatVND(data.order.totalAmount)}
                  </span>
                </div>
              </div>

              {isDirectOrder ? (
                <div className="p-2.5 rounded-[5px] bg-[#FFFFFF] border border-[#231F20]/12 text-[13px] sm:text-[13.5px] leading-[1.55] text-[#231F20]">
                  {data.savedOffline ? (
                    <>
                      Hóa đơn đã được sao chép sẵn. Hãy bấm nút{' '}
                      <strong>Gửi qua Zalo</strong> hoặc{' '}
                      <strong>Gửi qua Facebook</strong> bên dưới rồi{' '}
                      <strong>Dán (Paste) &amp; Gửi</strong> cho bếp chốt đơn ngay nhé!
                    </>
                  ) : (
                    <>
                      Đơn hàng của bạn đã được lưu tại bếp. Bếp sẽ gọi xác nhận qua số{' '}
                      <strong className="price-num">{data.order.customerPhone}</strong>{' '}
                      hoặc bạn có thể bấm <strong>Gửi phiếu qua Zalo / Facebook</strong> bên dưới để chốt nhanh hơn.
                    </>
                  )}
                </div>
              ) : (
                <div className="p-2.5 rounded-[5px] bg-[#FFFFFF] border border-[#231F20]/12 text-[13.5px] sm:text-[14px] leading-[1.55] text-[#231F20]">
                  <strong className="text-[#B83B2B]">Bước cuối cùng:</strong>{' '}
                  {redirectTriggered ? 'Đã mở ' : 'Khi '}
                  <strong>{channelLabel}</strong>
                  {redirectTriggered ? ', bạn ' : ' mở ra, bạn '}
                  <strong>chạm giữ vào ô nhắn tin → chọn DÁN (PASTE) → bấm GỬI</strong>{' '}
                  để bếp nhận đơn ngay nhé!
                </div>
              )}
            </div>

              {/* Khung xem trước thông tin gửi bếp */}
            <div className="mt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span className="text-[12.5px] sm:text-[13px] font-medium text-[#6A615B]">
                  Nội dung đặt món gửi bếp:
                </span>
                <button
                  type="button"
                  onClick={handleCopyAgain}
                  className="inline-flex items-center gap-1.5 text-[12.5px] sm:text-[13px] font-semibold text-[#B83B2B] hover:underline bg-transparent border-0 p-0 cursor-pointer shrink-0"
                >
                  {copiedAgain ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Đã copy lại!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy lại</span>
                    </>
                  )}
                </button>
              </div>

              <pre className="m-0 p-3 sm:p-3.5 max-h-36 sm:max-h-44 overflow-y-auto overflow-x-hidden rounded-[4px] border border-[#231F20]/14 bg-[#FDFBF7] font-sans text-[12.5px] sm:text-[13px] leading-[1.55] text-[#4A433F] whitespace-pre-wrap break-words">
                {data.clipboardText}
              </pre>
            </div>

            {/* Cụm nút hành động sau khi đặt món */}
            {isDirectOrder ? (
              <div className="mt-5 sm:mt-6 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <a
                    href={zaloUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-step inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-[4px] bg-[#283E30] hover:bg-[#1E3024] text-[#FAF7F2] text-[14px] font-medium no-underline"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    <span>Gửi phiếu qua Zalo</span>
                  </a>
                  <a
                    href={facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-step inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-[4px] border border-[#231F20]/22 bg-[#FDFBF7] hover:bg-[#F2ECE1] text-[#231F20] text-[14px] font-medium no-underline"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Gửi qua Facebook</span>
                  </a>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  className="btn-step w-full h-11 px-4 rounded-[4px] bg-[#B83B2B] hover:bg-[#9A2E20] text-[#FAF7F2] text-[14.5px] font-medium cursor-pointer border-0"
                >
                  Hoàn tất &amp; Quay lại thực đơn
                </button>
              </div>
            ) : (
              <div className="mt-5 sm:mt-6 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={handleCopyAgain}
                  className="btn-step inline-flex items-center justify-center gap-2 h-11 px-4 rounded-[4px] border border-[#231F20]/22 bg-[#FDFBF7] hover:bg-[#F2ECE1] text-[#231F20] text-[14px] sm:text-[14.5px] font-medium cursor-pointer"
                >
                  {copiedAgain ? (
                    <>
                      <Check className="w-4 h-4 text-[#283E30] shrink-0" />
                      <span>Đã sao chép hóa đơn</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4 shrink-0" />
                      <span>Copy lại hóa đơn</span>
                    </>
                  )}
                </button>

                <a
                  href={redirectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-step flex-1 inline-flex items-center justify-center gap-2 h-11 px-4 sm:px-5 rounded-[4px] bg-[#B83B2B] hover:bg-[#9A2E20] text-[#FAF7F2] text-[14.5px] sm:text-[15px] font-medium no-underline"
                >
                  <span>Mở {channelLabel} ngay</span>
                  <ExternalLink className="w-4 h-4 shrink-0" />
                </a>
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
