import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  MapPin,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  WifiOff,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MAX_ITEM_NOTE_LENGTH,
  MAX_QTY_PER_LINE,
  MAX_TOTAL_CART_QTY,
  useCart,
} from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { fetchProducts, submitOrder } from '../services/api';
import type { OrderResponse } from '../types/shop';
import { buildOrderClipboardText, formatVND } from '../utils/format';

export type PaymentMethod = 'COD' | 'TRANSFER';

export interface CompletedOrderModalData {
  order: OrderResponse;
  clipboardText: string;
  copiedAutomatically: boolean;
  savedOffline?: boolean;
  paymentMethod?: PaymentMethod;
  deliverySlot?: string;
}

interface CartDrawerProps {
  onOrderCompleted: (data: CompletedOrderModalData) => void;
}

type DeliveryMethod = 'DELIVERY' | 'PICKUP';

const DELIVERY_TIME_SLOTS = [
  'Giao ngay (1–2 giờ)',
  'Mẻ sáng nóng (05:30 – 08:00)',
  'Mẻ trưa (09:30 – 12:00)',
  'Mẻ chiều (14:30 – 18:00)',
] as const;

const PICKUP_MIN_TIME = '05:30';
const PICKUP_MAX_TIME = '20:00';

function getDefaultPickupTime(): string {
  const now = new Date();
  // Cộng thêm 30 phút chuẩn bị và làm tròn lên bội số 15 phút
  const totalMinutes = now.getHours() * 60 + now.getMinutes() + 30;
  const rounded = Math.ceil(totalMinutes / 15) * 15;
  const minMinutes = 5 * 60 + 30; // 05:30
  const maxMinutes = 20 * 60; // 20:00
  const clamped =
    rounded < minMinutes || rounded > maxMinutes ? 9 * 60 : rounded;
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function isPickupTimeInRange(timeValue: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(timeValue)) return false;
  return timeValue >= PICKUP_MIN_TIME && timeValue <= PICKUP_MAX_TIME;
}

const CUSTOMER_INFO_STORAGE_KEY = 'omnishop_customer_profile_v1';
const RECENT_ORDERS_STORAGE_KEY = 'omnishop_recent_orders_v1';

interface SavedCustomerProfile {
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
}

interface StoredRecentOrder {
  orderCode: string;
  totalAmount: number;
  itemCount: number;
  createdAt: string;
  clipboardText: string;
  order: OrderResponse;
}

function readSavedProfile(): SavedCustomerProfile {
  if (typeof window === 'undefined') {
    return { customerName: '', customerPhone: '', shippingAddress: '' };
  }
  try {
    const raw = window.localStorage.getItem(CUSTOMER_INFO_STORAGE_KEY);
    if (!raw) return { customerName: '', customerPhone: '', shippingAddress: '' };
    const parsed = JSON.parse(raw) as Partial<SavedCustomerProfile>;
    return {
      customerName: typeof parsed.customerName === 'string' ? parsed.customerName : '',
      customerPhone: typeof parsed.customerPhone === 'string' ? parsed.customerPhone : '',
      shippingAddress:
        typeof parsed.shippingAddress === 'string' ? parsed.shippingAddress : '',
    };
  } catch {
    return { customerName: '', customerPhone: '', shippingAddress: '' };
  }
}

function readRecentOrders(): StoredRecentOrder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECENT_ORDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as StoredRecentOrder[]).slice(0, 5) : [];
  } catch {
    return [];
  }
}

function saveRecentOrder(entry: StoredRecentOrder): StoredRecentOrder[] {
  const existing = readRecentOrders().filter(
    (item) => item.orderCode !== entry.orderCode,
  );
  const next = [entry, ...existing].slice(0, 5);
  try {
    window.localStorage.setItem(RECENT_ORDERS_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

const DRAWER_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

function isValidVietnamesePhone(raw: string): boolean {
  const clean = raw.trim().replace(/[\s.-]+/g, '');
  return /^(0(3|5|7|8|9)[0-9]{8}|\+84(3|5|7|8|9)[0-9]{8})$/.test(clean);
}

export function CartDrawer({ onOrderCompleted }: CartDrawerProps) {
  const {
    items,
    totalQuantity,
    totalAmount,
    isDrawerOpen,
    cartNotice,
    lastRemoved,
    closeDrawer,
    clearCartNotice,
    updateQuantity,
    updateItemNote,
    removeItem,
    clearCart,
    undoLastRemove,
    dismissUndo,
    acknowledgePriceChanges,
    syncCatalogProducts,
  } = useCart();
  const { settings } = useSiteSettings();
  const isTet = settings.tetThemeEnabled;

  const initialProfile = useMemo(() => readSavedProfile(), []);
  const [customerName, setCustomerName] = useState(initialProfile.customerName);
  const [customerPhone, setCustomerPhone] = useState(initialProfile.customerPhone);
  const [shippingAddress, setShippingAddress] = useState(
    initialProfile.shippingAddress,
  );
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('DELIVERY');
  const [deliverySlot, setDeliverySlot] = useState<string>(DELIVERY_TIME_SLOTS[0]);
  const [pickupTime, setPickupTime] = useState<string>(() => getDefaultPickupTime());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [note, setNote] = useState('');
  const [website, setWebsite] = useState('');
  const [recentOrders, setRecentOrders] = useState<StoredRecentOrder[]>(() =>
    readRecentOrders(),
  );

  const [editingNoteKey, setEditingNoteKey] = useState<string | null>(null);
  const [draftNoteValue, setDraftNoteValue] = useState('');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  const [fieldErrors, setFieldErrors] = useState<{
    customerName?: string;
    customerPhone?: string;
    shippingAddress?: string;
    pickupTime?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const nameInputRef = useRef<HTMLInputElement | null>(null);
  const phoneInputRef = useRef<HTMLInputElement | null>(null);
  const addressInputRef = useRef<HTMLInputElement | null>(null);
  const pickupTimeInputRef = useRef<HTMLInputElement | null>(null);

  // Theo dõi trạng thái kết nối mạng để cảnh báo sớm cho khách
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Reset trạng thái sửa ghi chú khi đóng drawer hoặc giỏ trống
  useEffect(() => {
    if (!isDrawerOpen || items.length === 0) {
      setEditingNoteKey(null);
    }
  }, [isDrawerOpen, items.length]);

  // Đồng bộ lại giá bán & trạng thái Còn hàng / Tạm hết mỗi khi khách mở giỏ hàng
  useEffect(() => {
    if (!isDrawerOpen || items.length === 0) return;
    let active = true;
    fetchProducts(null)
      .then((res) => {
        if (!active) return;
        syncCatalogProducts(res.data, !res.fromFallback);
      })
      .catch(() => {
        // Giữ nguyên dữ liệu hiện có trong giỏ nếu mạng gián đoạn tạm thời
      });
    return () => {
      active = false;
    };
  }, [isDrawerOpen, items.length, syncCatalogProducts]);

  const unavailableItems = useMemo(
    () => items.filter((entry) => !entry.product.isAvailable),
    [items],
  );
  const hasUnavailableItems = unavailableItems.length > 0;

  const priceChangedItems = useMemo(
    () =>
      items.filter(
        (entry) =>
          entry.priceChangedFrom !== undefined &&
          entry.priceChangedFrom !== entry.product.price,
      ),
    [items],
  );

  const handleRemoveUnavailable = () => {
    for (const entry of unavailableItems) {
      removeItem(entry.lineKey);
    }
    setSubmitError(null);
  };

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) {
        closeDrawer();
      }
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isDrawerOpen, closeDrawer, isSubmitting]);

  const validateForm = (): boolean => {
    const nextErrors: {
      customerName?: string;
      customerPhone?: string;
      shippingAddress?: string;
      pickupTime?: string;
    } = {};

    if (deliveryMethod === 'PICKUP') {
      if (!pickupTime.trim()) {
        nextErrors.pickupTime = 'Vui lòng chọn giờ ghé bếp lấy món trong ngày.';
      } else if (!isPickupTimeInRange(pickupTime)) {
        nextErrors.pickupTime = `Giờ ghé lấy cần nằm trong khung mở bếp (${PICKUP_MIN_TIME} – ${PICKUP_MAX_TIME}).`;
      }
    }

    const cleanName = customerName.trim();
    if (!cleanName) {
      nextErrors.customerName = 'Vui lòng nhập họ tên người nhận hàng.';
    } else if (cleanName.length < 2 || /^[0-9\s]+$/.test(cleanName)) {
      nextErrors.customerName = 'Họ tên chưa hợp lệ (tối thiểu 2 ký tự chữ).';
    }

    if (!isValidVietnamesePhone(customerPhone)) {
      nextErrors.customerPhone =
        'Vui lòng nhập số điện thoại di động Việt Nam 10 số hợp lệ (VD: 0912345678).';
    }

    const cleanAddress = shippingAddress.trim();
    if (deliveryMethod === 'DELIVERY') {
      if (!cleanAddress) {
        nextErrors.shippingAddress =
          'Vui lòng ghi rõ số nhà, tên đường và quận/huyện nhận hàng.';
      } else if (cleanAddress.length < 6) {
        nextErrors.shippingAddress =
          'Địa chỉ hơi ngắn, vui lòng ghi rõ số nhà/ngõ và tên đường để shipper dễ tìm.';
      }
    }

    setFieldErrors(nextErrors);

    // Tự cuộn & focus vào ô lỗi đầu tiên để khách sửa ngay
    if (nextErrors.pickupTime) {
      pickupTimeInputRef.current?.focus();
      pickupTimeInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (nextErrors.customerName) {
      nameInputRef.current?.focus();
      nameInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (nextErrors.customerPhone) {
      phoneInputRef.current?.focus();
      phoneInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else if (nextErrors.shippingAddress) {
      addressInputRef.current?.focus();
      addressInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    return Object.keys(nextErrors).length === 0;
  };

  const handleCheckout = async () => {
    if (isSubmitting) return; // Chặn double-click / double-submit
    setSubmitError(null);

    if (items.length === 0 || totalAmount <= 0) {
      setSubmitError('Giỏ hàng hiện đang trống hoặc chưa hợp lệ. Vui lòng chọn lại món.');
      return;
    }
    if (hasUnavailableItems) {
      setSubmitError(
        'Trong giỏ đang có món tạm hết mẻ hôm nay. Vui lòng bấm "Gỡ nhanh món tạm hết" trước khi thanh toán.',
      );
      return;
    }
    if (!validateForm()) return;

    setIsSubmitting(true);
    try {
      const cleanPhone = customerPhone.trim().replace(/[\s.-]+/g, '');
      const resolvedAddress =
        deliveryMethod === 'PICKUP'
          ? `Ghé bếp lấy trực tiếp (${settings.district})`
          : shippingAddress.trim();

      const itemNotesSummary = items
        .filter((entry) => entry.itemNote?.trim())
        .map(
          (entry) =>
            `${entry.product.name}${entry.variantLabel ? ` (${entry.variantLabel})` : ''}: ${entry.itemNote?.trim()}`,
        );

      const resolvedTimeText =
        deliveryMethod === 'PICKUP'
          ? `Trong ngày lúc ${pickupTime}`
          : deliverySlot;

      const metaParts = [
        `Hình thức: ${deliveryMethod === 'PICKUP' ? 'Ghé bếp lấy' : 'Giao tận nơi'}`,
        deliveryMethod === 'PICKUP'
          ? `Giờ ghé lấy: ${resolvedTimeText}`
          : `Khung giờ: ${resolvedTimeText}`,
        `Thanh toán: ${paymentMethod === 'TRANSFER' ? 'Chuyển khoản' : 'Tiền mặt (COD)'}`,
      ];
      if (itemNotesSummary.length > 0) {
        metaParts.push(`Lưu ý món: ${itemNotesSummary.join('; ')}`);
      }
      if (note.trim()) {
        metaParts.push(`Lời nhắn: ${note.trim()}`);
      }
      const composedNote = metaParts.join(' · ');

      // Ghi nhớ thông tin người đặt cho lần đặt sau
      try {
        window.localStorage.setItem(
          CUSTOMER_INFO_STORAGE_KEY,
          JSON.stringify({
            customerName: customerName.trim(),
            customerPhone: cleanPhone,
            shippingAddress: shippingAddress.trim(),
          }),
        );
      } catch {
        // ignore storage errors
      }

      const createdOrder = await submitOrder(
        {
          customerName: customerName.trim(),
          customerPhone: cleanPhone,
          shippingAddress: resolvedAddress,
          note: composedNote,
          website: website || undefined,
          contactChannel: 'DIRECT',
          items: items.map((entry) => ({
            productId: entry.product.id,
            quantity: entry.quantity,
          })),
        },
        items,
      );

      const clipboardText = buildOrderClipboardText(
        createdOrder,
        settings.brandName,
        settings.orderMessageTemplate,
      );

      const updatedHistory = saveRecentOrder({
        orderCode: createdOrder.orderCode,
        totalAmount: createdOrder.totalAmount,
        itemCount: items.reduce((sum, entry) => sum + entry.quantity, 0),
        createdAt: createdOrder.createdAt,
        clipboardText,
        order: createdOrder,
      });
      setRecentOrders(updatedHistory);

      clearCart(false);
      closeDrawer();
      onOrderCompleted({
        order: createdOrder,
        clipboardText,
        copiedAutomatically: false,
        savedOffline: createdOrder.savedOffline,
        paymentMethod,
        deliverySlot: resolvedTimeText,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Đã có lỗi khi thanh toán đơn hàng. Giỏ hàng và thông tin của bạn vẫn được giữ nguyên — vui lòng thử lại.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cart-drawer-title"
        >
          {/* Nền tối */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              if (!isSubmitting) closeDrawer();
            }}
            className="fixed inset-0 bg-[#231F20]/55"
          />

          {/* Slide-over Drawer */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.3, ease: DRAWER_EASE }}
            className="relative z-10 w-full max-w-[468px] h-[100dvh] max-h-[100dvh] bg-[#FAF7F2] border-l border-[#231F20]/16 flex flex-col shadow-2xl"
          >
            {/* Đầu Drawer */}
            <div className="px-4 py-3.5 sm:px-6 sm:py-4.5 border-b border-[#231F20]/12 flex items-center justify-between gap-2 bg-[#FDFBF7] shrink-0">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <ShoppingBag
                  className={`w-5 h-5 shrink-0 ${
                    isTet ? 'text-[#9E1B1B]' : 'text-[#B83B2B]'
                  }`}
                  strokeWidth={1.9}
                />
                <h2
                  id="cart-drawer-title"
                  className="m-0 font-serif text-[18px] min-[380px]:text-[20px] sm:text-[22px] leading-tight text-[#231F20] truncate"
                >
                  Giỏ Hàng
                </h2>
              </div>

              <button
                type="button"
                onClick={closeDrawer}
                disabled={isSubmitting}
                aria-label="Đóng giỏ hàng"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-[4px] border border-[#231F20]/15 bg-[#FAF7F2] flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1] disabled:opacity-50 shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thân Drawer cuộn mượt */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-5 space-y-3.5">
              {/* Banner Hoàn tác (Undo) khi vừa xóa nhầm 1 món hoặc xóa giỏ */}
              <AnimatePresence>
                {lastRemoved && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    role="status"
                    className="p-3 rounded-[6px] bg-[#18221D] text-[#FAF7F2] text-[13px] flex items-center justify-between gap-2.5 shadow-sm"
                  >
                    <span className="min-w-0 truncate">{lastRemoved.label}</span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={undoLastRemove}
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-[4px] bg-[#F4CE6A] hover:bg-[#FFE08A] text-[#222423] text-[12px] font-bold border-0 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Hoàn tác</span>
                      </button>
                      <button
                        type="button"
                        onClick={dismissUndo}
                        aria-label="Đóng thông báo hoàn tác"
                        className="w-6 h-6 flex items-center justify-center text-[#FAF7F2]/70 hover:text-[#FFFFFF] bg-transparent border-0 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Cảnh báo Mất mạng (Offline) */}
              {!isOnline && (
                <div
                  role="status"
                  className="p-3 rounded-[6px] border border-[#D99B26]/50 bg-[#D99B26]/12 text-[#5A3D06] text-[12.5px] flex items-start gap-2"
                >
                  <WifiOff className="w-4 h-4 mt-0.5 shrink-0 text-[#B87D14]" />
                  <span>
                    Kết nối mạng đang gián đoạn. Giỏ hàng và thông tin của bạn vẫn được giữ nguyên — vui lòng kiểm tra lại kết nối để hoàn tất thanh toán.
                  </span>
                </div>
              )}

              {/* Cảnh báo giới hạn số lượng / thông báo giỏ */}
              {cartNotice && (
                <div
                  role="status"
                  className="p-3 rounded-[6px] border border-[#D99B26]/50 bg-[#FFF8E7] text-[#5A2A22] text-[12.5px] flex items-start justify-between gap-2"
                >
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#C47F17]" />
                    <span>{cartNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={clearCartNotice}
                    aria-label="Đóng cảnh báo"
                    className="w-6 h-6 flex items-center justify-center text-[#6A615B] hover:text-[#231F20] bg-transparent border-0 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {items.length === 0 ? (
                <div className="py-10 sm:py-12 text-center space-y-6">
                  <div>
                    <p className="m-0 font-serif text-[20px] sm:text-[22px] text-[#231F20]">
                      Giỏ hàng hiện chưa có món nào.
                    </p>
                    <p className="mt-2 mb-5 text-[14.5px] sm:text-[15px] text-[#6A615B]">
                      Chọn giò chả, nem tôm cuốn sẵn hoặc hộp quà biếu trong thực đơn để bếp chuẩn bị nhé.
                    </p>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className={`btn-step inline-flex items-center justify-center h-11 px-5 rounded-[4px] text-[#FAF7F2] text-[15px] font-medium cursor-pointer border-0 ${
                        isTet
                          ? 'bg-[#9E1B1B] hover:bg-[#7D1313]'
                          : 'bg-[#B83B2B] hover:bg-[#9A2E20]'
                      }`}
                    >
                      Quay lại chọn món
                    </button>
                  </div>

                  {recentOrders.length > 0 && (
                    <div className="pt-5 border-t border-[#231F20]/12 text-left space-y-2.5">
                      <p className="m-0 text-[12px] uppercase tracking-[0.12em] font-semibold text-[#283E30]">
                        Đơn bạn vừa đặt gần đây
                      </p>
                      <div className="space-y-2">
                        {recentOrders.map((rec) => (
                          <button
                            key={rec.orderCode}
                            type="button"
                            onClick={() => {
                              closeDrawer();
                              onOrderCompleted({
                                order: rec.order,
                                clipboardText: rec.clipboardText,
                                copiedAutomatically: false,
                              });
                            }}
                            className="w-full p-3 rounded-[6px] bg-[#FFFFFF] hover:bg-[#F2ECE1] border border-[#231F20]/12 text-left flex items-center justify-between gap-2 cursor-pointer transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="m-0 font-semibold text-[13.5px] text-[#231F20] truncate">
                                {rec.order.items[0]?.productName || 'Phiếu đặt món'}
                                {rec.order.items.length > 1
                                  ? ` (+${rec.order.items.length - 1} món)`
                                  : ''}
                              </p>
                              <p className="m-0 mt-0.5 text-[12px] text-[#6A615B]">
                                {rec.itemCount} phần ·{' '}
                                {new Date(rec.createdAt).toLocaleTimeString('vi-VN', {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}{' '}
                                · Xem lại phiếu đơn
                              </p>
                            </div>
                            <span className="price-num text-[14px] font-semibold text-[#B83B2B] shrink-0">
                              {formatVND(rec.totalAmount)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Cảnh báo món vừa hết mẻ */}
                  {hasUnavailableItems && (
                    <div
                      role="alert"
                      className="p-3.5 rounded-[6px] border border-[#B83B2B]/35 bg-[#B83B2B]/8 text-[#231F20] text-[13.5px] space-y-2.5"
                    >
                      <div className="flex items-start gap-2 text-[#B83B2B] font-medium">
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                        <span>
                          Có {unavailableItems.length} món trong giỏ vừa hết mẻ hôm nay. Vui lòng gỡ món tạm hết để tiếp tục đặt hàng.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveUnavailable}
                        className="btn-step inline-flex items-center justify-center h-8 px-3 rounded-[4px] bg-[#B83B2B] hover:bg-[#9A2E20] text-[#FAF7F2] text-[12.5px] font-medium cursor-pointer border-0"
                      >
                        Gỡ nhanh món tạm hết ({unavailableItems.length})
                      </button>
                    </div>
                  )}

                  {/* Cảnh báo giá món vừa được bếp cập nhật */}
                  {priceChangedItems.length > 0 && (
                    <div
                      role="status"
                      className="p-3 rounded-[6px] border border-[#D99B26]/50 bg-[#FFF8E7] text-[#5A3D06] text-[13px] flex items-start justify-between gap-2.5"
                    >
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0 text-[#B87D14]" />
                        <span>
                          Giá của {priceChangedItems.length} món vừa được bếp cập nhật theo bảng giá mới nhất. Tổng tiền đã tự động tính lại.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={acknowledgePriceChanges}
                        className="shrink-0 h-7 px-2.5 rounded-[4px] bg-[#FFFFFF] border border-[#D99B26]/45 text-[#5A3D06] text-[11.5px] font-semibold cursor-pointer"
                      >
                        Đã hiểu
                      </button>
                    </div>
                  )}

                  {/* Danh sách món trong giỏ */}
                  <ul className="list-none m-0 p-0 divide-y divide-[#231F20]/12 border-b border-[#231F20]/12 overflow-hidden">
                    <AnimatePresence initial={false}>
                      {items.map((entry) => {
                        const {
                          lineKey,
                          product,
                          quantity,
                          variantLabel,
                          itemNote,
                          priceChangedFrom,
                        } = entry;
                        const itemUnavailable = !product.isAvailable;
                        const atLineMax = quantity >= MAX_QTY_PER_LINE;
                        const atCartMax = totalQuantity >= MAX_TOTAL_CART_QTY;
                        const isEditingNote = editingNoteKey === lineKey;

                        return (
                          <motion.li
                            key={lineKey}
                            layout
                            initial={{ opacity: 0, x: 18 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{
                              opacity: 0,
                              x: -24,
                              height: 0,
                              paddingTop: 0,
                              paddingBottom: 0,
                            }}
                            transition={{ duration: 0.22, ease: DRAWER_EASE }}
                            className="py-3.5 sm:py-4 flex gap-3 sm:gap-3.5"
                          >
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-[5px] object-cover border border-[#231F20]/12 shrink-0 bg-[#F2ECE1] ${
                                itemUnavailable
                                  ? 'opacity-65 grayscale-[30%]'
                                  : ''
                              }`}
                            />

                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <h3
                                    className={`m-0 font-serif text-[15.5px] sm:text-[16.5px] leading-[1.3] ${
                                      itemUnavailable
                                        ? 'text-[#6A615B]'
                                        : 'text-[#231F20]'
                                    }`}
                                  >
                                    {product.name}
                                  </h3>
                                  {itemUnavailable && (
                                    <span className="mt-1 inline-block px-2 py-0.5 rounded-[3px] bg-[#3A3D3B] text-[#FAF9F5] text-[11px] font-medium">
                                      Tạm hết mẻ hôm nay
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeItem(lineKey)}
                                  aria-label={`Xóa ${product.name} khỏi giỏ`}
                                  className="p-1.5 -mr-1.5 -mt-1 text-[#6A615B] hover:text-[#B83B2B] cursor-pointer bg-transparent border-0 shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              {/* Quy cách & Đơn giá (có hiện giá cũ gạch ngang nếu giá vừa đổi) */}
                              <p className="m-0 mt-0.5 text-[12.5px] text-[#6A615B] flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                                <span className="font-medium text-[#4A433F]">
                                  {variantLabel || product.weightOrUnit}
                                </span>
                                <span>·</span>
                                {priceChangedFrom !== undefined &&
                                  priceChangedFrom !== product.price && (
                                    <span className="price-num line-through text-[#8C7E76]">
                                      {formatVND(priceChangedFrom)}
                                    </span>
                                  )}
                                <span className="price-num font-semibold text-[#9E1B1B]">
                                  {formatVND(product.price)}
                                </span>
                              </p>

                              {/* Ghi chú riêng của từng món (xem / sửa trực tiếp trong giỏ) */}
                              {isEditingNote ? (
                                <div className="mt-2 flex items-center gap-1.5">
                                  <input
                                    type="text"
                                    maxLength={MAX_ITEM_NOTE_LENGTH}
                                    value={draftNoteValue}
                                    onChange={(e) => setDraftNoteValue(e.target.value)}
                                    onKeyDown={(e) => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        updateItemNote(lineKey, draftNoteValue);
                                        setEditingNoteKey(null);
                                      } else if (e.key === 'Escape') {
                                        setEditingNoteKey(null);
                                      }
                                    }}
                                    placeholder="VD: cắt lát sẵn, ít cay..."
                                    aria-label={`Ghi chú cho ${product.name}`}
                                    className="flex-1 min-w-0 h-8 px-2.5 rounded-[4px] border border-[#9E1B1B]/50 bg-[#FFFFFF] text-[12.5px] text-[#231F20] outline-none"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      updateItemNote(lineKey, draftNoteValue);
                                      setEditingNoteKey(null);
                                    }}
                                    className="h-8 px-2.5 rounded-[4px] bg-[#283E30] text-[#FFFFFF] text-[11.5px] font-semibold border-0 cursor-pointer shrink-0"
                                  >
                                    Lưu
                                  </button>
                                </div>
                              ) : (
                                <div className="mt-1 flex items-center gap-1.5 text-[12px]">
                                  {itemNote ? (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingNoteKey(lineKey);
                                        setDraftNoteValue(itemNote);
                                      }}
                                      className="inline-flex items-center gap-1 text-left text-[#4A433F] hover:text-[#9E1B1B] bg-[#F2ECE1]/80 px-2 py-0.5 rounded-[4px] border-0 cursor-pointer max-w-full"
                                    >
                                      <Pencil className="w-3 h-3 shrink-0 text-[#9E1B1B]" />
                                      <span className="truncate italic">{itemNote}</span>
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingNoteKey(lineKey);
                                        setDraftNoteValue('');
                                      }}
                                      className="inline-flex items-center gap-1 text-[#6A615B] hover:text-[#9E1B1B] bg-transparent border-0 p-0 cursor-pointer text-[11.5px]"
                                    >
                                      <Pencil className="w-3 h-3" />
                                      <span>Thêm ghi chú món</span>
                                    </button>
                                  )}
                                </div>
                              )}

                              <div className="mt-2.5 flex items-center justify-between gap-2 flex-wrap">
                                <div className="inline-flex items-center border border-[#231F20]/20 rounded-[4px] bg-[#FDFBF7] h-8 sm:h-9">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuantity(lineKey, quantity - 1)
                                    }
                                    aria-label={
                                      quantity <= 1
                                        ? `Gỡ ${product.name} khỏi giỏ`
                                        : `Giảm số lượng ${product.name}`
                                    }
                                    className="w-8 h-full flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1] bg-transparent border-0"
                                  >
                                    {quantity <= 1 ? (
                                      <Trash2 className="w-3.5 h-3.5 text-[#B83B2B]" />
                                    ) : (
                                      <Minus className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <span className="price-num min-w-[28px] sm:min-w-[32px] text-center text-[13.5px] sm:text-[14px] font-semibold text-[#231F20]">
                                    {quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={itemUnavailable || atLineMax || atCartMax}
                                    onClick={() =>
                                      updateQuantity(lineKey, quantity + 1)
                                    }
                                    aria-label={`Tăng số lượng ${product.name}`}
                                    title={
                                      atLineMax
                                        ? `Tối đa ${MAX_QTY_PER_LINE} phần/món`
                                        : atCartMax
                                          ? `Tối đa ${MAX_TOTAL_CART_QTY} phần/đơn`
                                          : undefined
                                    }
                                    className="w-8 h-full flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1] disabled:opacity-35 disabled:cursor-not-allowed bg-transparent border-0"
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>

                                <span
                                  className={`price-num text-[14.5px] sm:text-[15.5px] font-semibold whitespace-nowrap ${
                                    itemUnavailable
                                      ? 'text-[#6A615B] line-through'
                                      : 'text-[#231F20]'
                                  }`}
                                >
                                  {formatVND(product.price * quantity)}
                                </span>
                              </div>
                            </div>
                          </motion.li>
                        );
                      })}
                    </AnimatePresence>
                  </ul>

                  {/* Form Thông tin giao hàng */}
                  <div className="relative pt-2">
                    <h3 className="m-0 mb-3.5 sm:mb-4 font-serif text-[18px] sm:text-[19px] text-[#231F20]">
                      Thông tin nhận hàng
                    </h3>

                    {/* Anti-bot Honeypot */}
                    <div
                      aria-hidden="true"
                      className="absolute -left-[9999px] w-px h-px overflow-hidden opacity-0 pointer-events-none"
                    >
                      <label htmlFor="order-website-hp">Website</label>
                      <input
                        id="order-website-hp"
                        name="website"
                        type="text"
                        maxLength={200}
                        tabIndex={-1}
                        autoComplete="off"
                        value={website}
                        onChange={(e) => setWebsite(e.target.value)}
                      />
                    </div>

                    <div className="space-y-3.5 sm:space-y-4">
                      {/* Hình thức nhận hàng */}
                      <div>
                        <span className="block text-[14px] font-medium text-[#231F20] mb-1.5">
                          Hình thức nhận hàng
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setDeliveryMethod('DELIVERY')}
                            className={`h-10 px-3 rounded-[4px] border text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                              deliveryMethod === 'DELIVERY'
                                ? isTet
                                  ? 'bg-[#9E1B1B] border-[#9E1B1B] text-[#FFF9EC]'
                                  : 'bg-[#283E30] border-[#283E30] text-[#FAF7F2]'
                                : 'bg-[#FDFBF7] border-[#231F20]/20 text-[#231F20] hover:bg-[#F2ECE1]'
                            }`}
                          >
                            <Truck className="w-4 h-4 shrink-0" />
                            <span>Giao tận nơi</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeliveryMethod('PICKUP');
                              setFieldErrors((prev) => ({
                                ...prev,
                                shippingAddress: undefined,
                              }));
                            }}
                            className={`h-10 px-3 rounded-[4px] border text-[13.5px] font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                              deliveryMethod === 'PICKUP'
                                ? isTet
                                  ? 'bg-[#9E1B1B] border-[#9E1B1B] text-[#FFF9EC]'
                                  : 'bg-[#283E30] border-[#283E30] text-[#FAF7F2]'
                                : 'bg-[#FDFBF7] border-[#231F20]/20 text-[#231F20] hover:bg-[#F2ECE1]'
                            }`}
                          >
                            <Store className="w-4 h-4 shrink-0" />
                            <span>Ghé bếp lấy</span>
                          </button>
                        </div>
                      </div>

                      {/* Chọn khung giờ giao (nếu Giao tận nơi) hoặc Chọn giờ ghé lấy trong ngày (nếu Ghé bếp lấy) */}
                      {deliveryMethod === 'DELIVERY' ? (
                        <div>
                          <span className="flex items-center gap-1.5 text-[14px] font-medium text-[#231F20] mb-1.5">
                            <Clock className="w-3.5 h-3.5 text-[#9E1B1B]" />
                            <span>Chọn khung giờ nhận món</span>
                          </span>
                          <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-1.5">
                            {DELIVERY_TIME_SLOTS.map((slot) => {
                              const active = deliverySlot === slot;
                              return (
                                <button
                                  key={slot}
                                  type="button"
                                  onClick={() => setDeliverySlot(slot)}
                                  className={`min-h-9 px-2.5 py-1.5 rounded-[4px] border text-[12.5px] text-left font-medium cursor-pointer transition-colors ${
                                    active
                                      ? isTet
                                        ? 'bg-[#9E1B1B]/10 border-[#9E1B1B] text-[#9E1B1B]'
                                        : 'bg-[#283E30]/12 border-[#283E30] text-[#283E30]'
                                      : 'bg-[#FDFBF7] border-[#231F20]/16 text-[#4A433F] hover:bg-[#F2ECE1]'
                                  }`}
                                >
                                  {slot}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <label
                              htmlFor="order-pickup-time"
                              className="flex items-center gap-1.5 text-[14px] font-medium text-[#231F20]"
                            >
                              <Clock className="w-3.5 h-3.5 text-[#9E1B1B]" />
                              <span>Giờ ghé lấy trong ngày</span>
                            </label>
                            <span className="text-[11.5px] font-medium text-[#6A615B]">
                              Hôm nay ({new Date().toLocaleDateString('vi-VN')})
                            </span>
                          </div>
                          <div className="flex items-center gap-2.5">
                            <input
                              ref={pickupTimeInputRef}
                              id="order-pickup-time"
                              type="time"
                              min={PICKUP_MIN_TIME}
                              max={PICKUP_MAX_TIME}
                              value={pickupTime}
                              onChange={(e) => {
                                setPickupTime(e.target.value);
                                if (fieldErrors.pickupTime) {
                                  setFieldErrors((prev) => ({
                                    ...prev,
                                    pickupTime: undefined,
                                  }));
                                }
                              }}
                              aria-invalid={Boolean(fieldErrors.pickupTime)}
                              aria-describedby={
                                fieldErrors.pickupTime ? 'err-pickup-time' : undefined
                              }
                              className={`h-11 px-3.5 rounded-[4px] border bg-[#FDFBF7] text-[15.5px] font-semibold text-[#231F20] price-num outline-none focus:border-[#9E1B1B] ${
                                fieldErrors.pickupTime
                                  ? 'border-[#B83B2B]'
                                  : 'border-[#231F20]/22'
                              }`}
                            />
                            <span className="text-[12.5px] text-[#6A615B] leading-snug">
                              Nhận trong ngày ({PICKUP_MIN_TIME} – {PICKUP_MAX_TIME})
                            </span>
                          </div>
                          {fieldErrors.pickupTime && (
                            <p
                              id="err-pickup-time"
                              className="m-0 mt-1.5 text-[13px] text-[#B83B2B]"
                            >
                              {fieldErrors.pickupTime}
                            </p>
                          )}
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="order-customer-name"
                          className="block text-[14px] font-medium text-[#231F20] mb-1.5"
                        >
                          Tên người nhận <span className="text-[#B83B2B]">*</span>
                        </label>
                        <input
                          ref={nameInputRef}
                          id="order-customer-name"
                          type="text"
                          maxLength={150}
                          autoComplete="name"
                          value={customerName}
                          onChange={(e) => {
                            setCustomerName(e.target.value);
                            if (fieldErrors.customerName) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                customerName: undefined,
                              }));
                            }
                          }}
                          aria-invalid={Boolean(fieldErrors.customerName)}
                          aria-describedby={
                            fieldErrors.customerName
                              ? 'err-customer-name'
                              : undefined
                          }
                          placeholder="VD: Nguyễn Thu Trang"
                          className={`w-full h-11 sm:h-12 px-3.5 rounded-[4px] border bg-[#FDFBF7] text-[16px] text-[#231F20] placeholder:text-[#6A615B]/60 ${
                            fieldErrors.customerName
                              ? 'border-[#B83B2B]'
                              : 'border-[#231F20]/22'
                          }`}
                        />
                        {fieldErrors.customerName && (
                          <p
                            id="err-customer-name"
                            className="m-0 mt-1.5 text-[13px] text-[#B83B2B]"
                          >
                            {fieldErrors.customerName}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="order-customer-phone"
                          className="block text-[14px] font-medium text-[#231F20] mb-1.5"
                        >
                          Số điện thoại nhận hàng{' '}
                          <span className="text-[#B83B2B]">*</span>
                        </label>
                        <input
                          ref={phoneInputRef}
                          id="order-customer-phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="tel"
                          value={customerPhone}
                          onChange={(e) => {
                            setCustomerPhone(e.target.value);
                            if (fieldErrors.customerPhone) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                customerPhone: undefined,
                              }));
                            }
                          }}
                          aria-invalid={Boolean(fieldErrors.customerPhone)}
                          aria-describedby={
                            fieldErrors.customerPhone
                              ? 'err-customer-phone'
                              : undefined
                          }
                          placeholder="VD: 0912345678"
                          className={`w-full h-11 sm:h-12 px-3.5 rounded-[4px] border bg-[#FDFBF7] text-[16px] text-[#231F20] placeholder:text-[#6A615B]/60 price-num ${
                            fieldErrors.customerPhone
                              ? 'border-[#B83B2B]'
                              : 'border-[#231F20]/22'
                          }`}
                        />
                        {fieldErrors.customerPhone && (
                          <p
                            id="err-customer-phone"
                            className="m-0 mt-1.5 text-[13px] text-[#B83B2B]"
                          >
                            {fieldErrors.customerPhone}
                          </p>
                        )}
                      </div>

                      {deliveryMethod === 'DELIVERY' ? (
                        <div>
                          <label
                            htmlFor="order-shipping-address"
                            className="block text-[14px] font-medium text-[#231F20] mb-1.5"
                          >
                            Địa chỉ giao hàng{' '}
                            <span className="text-[#B83B2B]">*</span>
                          </label>
                          <input
                            ref={addressInputRef}
                            id="order-shipping-address"
                            type="text"
                            maxLength={500}
                            autoComplete="street-address"
                            value={shippingAddress}
                            onChange={(e) => {
                              setShippingAddress(e.target.value);
                              if (fieldErrors.shippingAddress) {
                                setFieldErrors((prev) => ({
                                  ...prev,
                                  shippingAddress: undefined,
                                }));
                              }
                            }}
                            aria-invalid={Boolean(fieldErrors.shippingAddress)}
                            aria-describedby={
                              fieldErrors.shippingAddress
                                ? 'err-shipping-address'
                                : undefined
                            }
                            placeholder="Số nhà, ngõ/đường, phường, quận..."
                            className={`w-full h-11 sm:h-12 px-3.5 rounded-[4px] border bg-[#FDFBF7] text-[16px] text-[#231F20] placeholder:text-[#6A615B]/60 ${
                              fieldErrors.shippingAddress
                                ? 'border-[#B83B2B]'
                                : 'border-[#231F20]/22'
                            }`}
                          />
                          {fieldErrors.shippingAddress && (
                            <p
                              id="err-shipping-address"
                              className="m-0 mt-1.5 text-[13px] text-[#B83B2B]"
                            >
                              {fieldErrors.shippingAddress}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-[6px] bg-[#F2ECE1] border border-[#283E30]/20 space-y-2.5 text-[13px] text-[#231F20]">
                          <div className="flex items-start gap-2">
                            <MapPin className="w-4 h-4 mt-0.5 text-[#9E1B1B] shrink-0" />
                            <div className="min-w-0">
                              <p className="m-0 font-semibold text-[#231F20]">
                                Địa chỉ ghé bếp lấy trực tiếp:
                              </p>
                              <p className="m-0 mt-0.5 text-[#4A433F] leading-relaxed">
                                {settings.district} ({settings.hours})
                              </p>
                            </div>
                          </div>
                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(settings.district)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1.5 h-8.5 px-3 rounded-[4px] border text-[12.5px] font-semibold no-underline transition-colors ${
                              isTet
                                ? 'bg-[#FFFFFF] border-[#9E1B1B]/35 text-[#9E1B1B] hover:bg-[#9E1B1B] hover:text-[#FFF9EC]'
                                : 'bg-[#FFFFFF] border-[#283E30]/35 text-[#283E30] hover:bg-[#283E30] hover:text-[#FAF7F2]'
                            }`}
                          >
                            <MapPin className="w-3.5 h-3.5 shrink-0" />
                            <span>Xem trên Google Maps</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        </div>
                      )}

                      {/* Thanh toán dự kiến */}
                      <div>
                        <span className="flex items-center gap-1.5 text-[14px] font-medium text-[#231F20] mb-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-[#9E1B1B]" />
                          <span>Thanh toán dự kiến</span>
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setPaymentMethod('COD')}
                            className={`h-9.5 px-2.5 rounded-[4px] border text-[13px] font-medium cursor-pointer transition-colors ${
                              paymentMethod === 'COD'
                                ? isTet
                                  ? 'bg-[#9E1B1B]/10 border-[#9E1B1B] text-[#9E1B1B]'
                                  : 'bg-[#283E30]/12 border-[#283E30] text-[#283E30]'
                                : 'bg-[#FDFBF7] border-[#231F20]/16 text-[#4A433F]'
                            }`}
                          >
                            Tiền mặt (COD)
                          </button>
                          <button
                            type="button"
                            onClick={() => setPaymentMethod('TRANSFER')}
                            className={`h-9.5 px-2.5 rounded-[4px] border text-[13px] font-medium cursor-pointer transition-colors ${
                              paymentMethod === 'TRANSFER'
                                ? isTet
                                  ? 'bg-[#9E1B1B]/10 border-[#9E1B1B] text-[#9E1B1B]'
                                  : 'bg-[#283E30]/12 border-[#283E30] text-[#283E30]'
                                : 'bg-[#FDFBF7] border-[#231F20]/16 text-[#4A433F]'
                            }`}
                          >
                            Chuyển khoản
                          </button>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="order-note"
                          className="block text-[14px] font-medium text-[#231F20] mb-1.5"
                        >
                          Ghi chú chung cho đơn (không bắt buộc)
                        </label>
                        <textarea
                          id="order-note"
                          rows={2}
                          maxLength={1000}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          placeholder="VD: Giao trước 17h30, nhờ bếp cho thêm gói tương ớt..."
                          className="w-full p-3.5 rounded-[4px] border border-[#231F20]/22 bg-[#FDFBF7] text-[16px] text-[#231F20] placeholder:text-[#6A615B]/60 resize-none"
                        />
                      </div>
                    </div>

                    {submitError && (
                      <div
                        role="alert"
                        className="mt-4 p-3.5 rounded-[4px] border border-[#B83B2B]/40 bg-[#B83B2B]/8 text-[#B83B2B] text-[14px] flex items-start gap-2.5"
                      >
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                        <span>{submitError}</span>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>

            {/* Chân Drawer cố định */}
            {items.length > 0 && (
              <div className="px-4 py-3.5 sm:px-6 sm:py-4.5 border-t border-[#231F20]/14 bg-[#FDFBF7] space-y-3 shrink-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[14.5px] sm:text-[15.5px] font-medium text-[#4A433F]">
                    Tổng thanh toán
                  </span>
                  <span
                    className={`price-num text-[20px] sm:text-[22px] font-semibold whitespace-nowrap ${
                      isTet ? 'text-[#9E1B1B]' : 'text-[#B83B2B]'
                    }`}
                  >
                    {formatVND(totalAmount)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={isSubmitting || hasUnavailableItems}
                  onClick={handleCheckout}
                  className={`btn-step w-full inline-flex items-center justify-center gap-2 h-11 sm:h-12 px-4 rounded-[4px] disabled:opacity-55 disabled:cursor-not-allowed text-[#FAF7F2] text-[15px] sm:text-[15.5px] font-semibold cursor-pointer border-0 ${
                    isTet
                      ? 'bg-[#9E1B1B] hover:bg-[#7D1313]'
                      : 'bg-[#B83B2B] hover:bg-[#9A2E20]'
                  }`}
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>
                    {paymentMethod === 'TRANSFER'
                      ? 'Thanh toán & đặt hàng'
                      : 'Xác nhận thanh toán'}
                  </span>
                </button>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
