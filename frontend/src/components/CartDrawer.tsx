import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useCart } from '../context/CartContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { fetchProducts, submitOrder } from '../services/api';
import type { ContactChannel, OrderResponse } from '../types/shop';
import { buildOrderClipboardText, formatVND } from '../utils/format';

export interface CompletedOrderModalData {
  order: OrderResponse;
  clipboardText: string;
  copiedAutomatically: boolean;
  savedOffline?: boolean;
}

interface CartDrawerProps {
  onOrderCompleted: (data: CompletedOrderModalData) => void;
}

type DeliveryMethod = 'DELIVERY' | 'PICKUP';
type PaymentMethod = 'COD' | 'TRANSFER';

const DELIVERY_TIME_SLOTS = [
  'Giao ngay (1–2 giờ)',
  'Mẻ sáng nóng (05:30 – 08:00)',
  'Mẻ trưa (09:30 – 12:00)',
  'Mẻ chiều (14:30 – 18:00)',
] as const;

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

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Chuyển sang fallback bên dưới
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function CartDrawer({ onOrderCompleted }: CartDrawerProps) {
  const {
    items,
    totalQuantity,
    totalAmount,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    clearCart,
    syncCatalogProducts,
  } = useCart();
  const { settings } = useSiteSettings();

  const initialProfile = useMemo(() => readSavedProfile(), []);
  const [customerName, setCustomerName] = useState(initialProfile.customerName);
  const [customerPhone, setCustomerPhone] = useState(initialProfile.customerPhone);
  const [shippingAddress, setShippingAddress] = useState(
    initialProfile.shippingAddress,
  );
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>('DELIVERY');
  const [deliverySlot, setDeliverySlot] = useState<string>(DELIVERY_TIME_SLOTS[0]);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('COD');
  const [note, setNote] = useState('');
  const [website, setWebsite] = useState('');
  const [recentOrders, setRecentOrders] = useState<StoredRecentOrder[]>(() =>
    readRecentOrders(),
  );

  const [fieldErrors, setFieldErrors] = useState<{
    customerName?: string;
    customerPhone?: string;
    shippingAddress?: string;
  }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittingChannel, setSubmittingChannel] =
    useState<ContactChannel | null>(null);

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

  const handleRemoveUnavailable = () => {
    for (const entry of unavailableItems) {
      removeItem(entry.product.id);
    }
    setSubmitError(null);
  };

  useEffect(() => {
    if (!isDrawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submittingChannel) {
        closeDrawer();
      }
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isDrawerOpen, closeDrawer, submittingChannel]);

  const validateForm = (): boolean => {
    const nextErrors: {
      customerName?: string;
      customerPhone?: string;
      shippingAddress?: string;
    } = {};

    if (!customerName.trim()) {
      nextErrors.customerName = 'Vui lòng nhập họ tên người nhận hàng.';
    }
    const cleanPhone = customerPhone.trim().replace(/[\s.-]+/g, '');
    if (!/^(0|\+84)[0-9]{8,10}$/.test(cleanPhone)) {
      nextErrors.customerPhone =
        'Vui lòng nhập số điện thoại 10 số hợp lệ (VD: 0912345678).';
    }
    if (deliveryMethod === 'DELIVERY' && !shippingAddress.trim()) {
      nextErrors.shippingAddress =
        'Vui lòng ghi rõ số nhà, tên đường và quận/huyện nhận hàng.';
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleCheckout = async (channel: ContactChannel) => {
    setSubmitError(null);
    if (items.length === 0) return;
    if (hasUnavailableItems) {
      setSubmitError(
        'Trong giỏ đang có món tạm hết mẻ hôm nay. Vui lòng gỡ món tạm hết trước khi chốt đơn.',
      );
      return;
    }
    if (!validateForm()) return;

    setSubmittingChannel(channel);
    try {
      const cleanPhone = customerPhone.trim().replace(/[\s.-]+/g, '');
      const resolvedAddress =
        deliveryMethod === 'PICKUP'
          ? `Ghé bếp lấy trực tiếp (${settings.district})`
          : shippingAddress.trim();

      const metaParts = [
        `Hình thức: ${deliveryMethod === 'PICKUP' ? 'Ghé bếp lấy' : 'Giao tận nơi'}`,
        `Khung giờ: ${deliverySlot}`,
        `Thanh toán: ${paymentMethod === 'TRANSFER' ? 'Chuyển khoản' : 'Tiền mặt (COD)'}`,
      ];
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
          contactChannel: channel,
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
      const copiedAutomatically = await copyTextSafe(clipboardText);

      const updatedHistory = saveRecentOrder({
        orderCode: createdOrder.orderCode,
        totalAmount: createdOrder.totalAmount,
        itemCount: items.reduce((sum, entry) => sum + entry.quantity, 0),
        createdAt: createdOrder.createdAt,
        clipboardText,
        order: createdOrder,
      });
      setRecentOrders(updatedHistory);

      clearCart();
      closeDrawer();
      onOrderCompleted({
        order: createdOrder,
        clipboardText,
        copiedAutomatically,
        savedOffline: createdOrder.savedOffline,
      });
    } catch (err) {
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Đã có lỗi khi lưu đơn hàng. Vui lòng thử lại.',
      );
    } finally {
      setSubmittingChannel(null);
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
          {/* Nền tối phẳng */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => {
              if (!submittingChannel) closeDrawer();
            }}
            className="fixed inset-0 bg-[#231F20]/55"
          />

          {/* Slide-over Drawer */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.32, ease: DRAWER_EASE }}
            className="relative z-10 w-full max-w-[460px] h-[100dvh] max-h-[100dvh] bg-[#FAF7F2] border-l border-[#231F20]/16 flex flex-col shadow-2xl"
          >
            {/* Đầu Drawer */}
            <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-b border-[#231F20]/12 flex items-center justify-between gap-2 bg-[#FDFBF7] shrink-0">
              <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
                <ShoppingBag
                  className="w-5 h-5 text-[#B83B2B] shrink-0"
                  strokeWidth={1.9}
                />
                <h2
                  id="cart-drawer-title"
                  className="m-0 font-serif text-[18px] min-[380px]:text-[20px] sm:text-[22px] leading-tight text-[#231F20] truncate"
                >
                  Giỏ món của bạn
                </h2>
                <span className="price-num text-[13px] sm:text-[13.5px] font-medium text-[#6A615B] shrink-0 whitespace-nowrap">
                  ({totalQuantity} món)
                </span>
              </div>

              <button
                type="button"
                onClick={closeDrawer}
                disabled={Boolean(submittingChannel)}
                aria-label="Đóng giỏ hàng"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-[4px] border border-[#231F20]/15 bg-[#FAF7F2] flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1] shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Thân Drawer cuộn mượt: Danh sách món + Form thông tin nhận hàng */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-5">
              {items.length === 0 ? (
                <div className="py-10 sm:py-12 text-center space-y-6">
                  <div>
                    <p className="m-0 font-serif text-[20px] sm:text-[22px] text-[#231F20]">
                      Giỏ hàng hiện chưa có món nào.
                    </p>
                    <p className="mt-2 mb-5 text-[14.5px] sm:text-[15px] text-[#6A615B]">
                      Chọn giò chả hoặc hộp nem tôm cuốn sẵn trong thực đơn để đặt
                      bếp chuẩn bị nhé.
                    </p>
                    <button
                      type="button"
                      onClick={closeDrawer}
                      className="btn-step inline-flex items-center justify-center h-11 px-5 rounded-[4px] bg-[#B83B2B] text-[#FAF7F2] text-[15px] font-medium cursor-pointer border-0"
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
                                · Xem lại thông tin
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
                  {hasUnavailableItems && (
                    <div
                      role="alert"
                      className="mb-3.5 p-3.5 rounded-[4px] border border-[#B83B2B]/35 bg-[#B83B2B]/8 text-[#231F20] text-[13.5px] space-y-2.5"
                    >
                      <div className="flex items-start gap-2 text-[#B83B2B] font-medium">
                        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                        <span>
                          Có {unavailableItems.length} món trong giỏ vừa hết mẻ
                          hôm nay. Vui lòng gỡ món tạm hết để tiếp tục đặt hàng.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveUnavailable}
                        className="btn-step inline-flex items-center justify-center h-8 px-3 rounded-[3px] bg-[#B83B2B] hover:bg-[#9A2E20] text-[#FAF7F2] text-[12.5px] font-medium cursor-pointer border-0"
                      >
                        Gỡ nhanh món tạm hết ({unavailableItems.length})
                      </button>
                    </div>
                  )}

                  {/* Danh sách món trong giỏ có hiệu ứng trượt mượt khi thêm/xóa */}
                  <ul className="list-none m-0 p-0 divide-y divide-[#231F20]/12 border-b border-[#231F20]/12 overflow-hidden">
                    <AnimatePresence initial={false}>
                      {items.map(({ product, quantity }) => {
                        const itemUnavailable = !product.isAvailable;
                        return (
                          <motion.li
                            key={product.id}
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
                            transition={{ duration: 0.24, ease: DRAWER_EASE }}
                            className="py-3.5 sm:py-4 flex gap-3 sm:gap-3.5"
                          >
                            <img
                              src={product.imageUrl}
                              alt={product.name}
                              className={`w-16 h-16 sm:w-20 sm:h-20 rounded-[4px] object-cover border border-[#231F20]/12 shrink-0 bg-[#F2ECE1] ${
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
                                    <span className="mt-1 inline-block px-2 py-0.5 rounded-[2px] bg-[#3A3D3B] text-[#FAF9F5] text-[11px] font-medium">
                                      Tạm hết mẻ hôm nay
                                    </span>
                                  )}
                                </div>
                                <button
                                  type="button"
                                  onClick={() => removeItem(product.id)}
                                  aria-label={`Xóa ${product.name} khỏi giỏ`}
                                  className="p-1.5 -mr-1.5 -mt-1 text-[#6A615B] hover:text-[#B83B2B] cursor-pointer bg-transparent border-0 shrink-0"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>

                              <p className="m-0 mt-0.5 text-[12.5px] text-[#6A615B]">
                                {product.weightOrUnit} ·{' '}
                                <span className="price-num">
                                  {formatVND(product.price)}
                                </span>
                              </p>

                              <div className="mt-2 sm:mt-2.5 flex items-center justify-between gap-2 flex-wrap">
                                <div className="inline-flex items-center border border-[#231F20]/20 rounded-[4px] bg-[#FDFBF7] h-8 sm:h-9">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuantity(product.id, quantity - 1)
                                    }
                                    aria-label={`Giảm số lượng ${product.name}`}
                                    className="w-7 sm:w-8 h-full flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1]"
                                  >
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className="price-num min-w-[26px] sm:min-w-[30px] text-center text-[13.5px] sm:text-[14px] font-semibold text-[#231F20]">
                                    {quantity}
                                  </span>
                                  <button
                                    type="button"
                                    disabled={itemUnavailable}
                                    onClick={() =>
                                      updateQuantity(product.id, quantity + 1)
                                    }
                                    aria-label={`Tăng số lượng ${product.name}`}
                                    className="w-7 sm:w-8 h-full flex items-center justify-center text-[#231F20] cursor-pointer hover:bg-[#F2ECE1] disabled:opacity-40 disabled:cursor-not-allowed"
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

                  {/* Form Thông tin giao hàng (label rõ phía trên, text 16px không bị zoom trên điện thoại) */}
                  <div className="relative mt-5 sm:mt-6">
                    <h3 className="m-0 mb-3.5 sm:mb-4 font-serif text-[18px] sm:text-[19px] text-[#231F20]">
                      Thông tin nhận hàng
                    </h3>

                    {/* Anti-bot Honeypot ẩn khỏi người dùng thật */}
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
                      {/* Bước chọn hình thức nhận món: Giao tận nơi / Ghé bếp lấy */}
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
                                ? 'bg-[#283E30] border-[#283E30] text-[#FAF7F2]'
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
                                ? 'bg-[#283E30] border-[#283E30] text-[#FAF7F2]'
                                : 'bg-[#FDFBF7] border-[#231F20]/20 text-[#231F20] hover:bg-[#F2ECE1]'
                            }`}
                          >
                            <Store className="w-4 h-4 shrink-0" />
                            <span>Ghé bếp lấy</span>
                          </button>
                        </div>
                      </div>

                      {/* Chọn khung giờ / mẻ ra lò */}
                      <div>
                        <span className="flex items-center gap-1.5 text-[14px] font-medium text-[#231F20] mb-1.5">
                          <Clock className="w-3.5 h-3.5 text-[#283E30]" />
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
                                    ? 'bg-[#283E30]/12 border-[#283E30] text-[#283E30]'
                                    : 'bg-[#FDFBF7] border-[#231F20]/16 text-[#4A433F] hover:bg-[#F2ECE1]'
                                }`}
                              >
                                {slot}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="order-customer-name"
                          className="block text-[14px] font-medium text-[#231F20] mb-1.5"
                        >
                          Tên người nhận <span className="text-[#B83B2B]">*</span>
                        </label>
                        <input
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
                          className="w-full h-11 sm:h-12 px-3.5 rounded-[4px] border border-[#231F20]/22 bg-[#FDFBF7] text-[16px] text-[#231F20] placeholder:text-[#6A615B]/60"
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
                          className="w-full h-11 sm:h-12 px-3.5 rounded-[4px] border border-[#231F20]/22 bg-[#FDFBF7] text-[16px] text-[#231F20] placeholder:text-[#6A615B]/60 price-num"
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
                            className="w-full h-11 sm:h-12 px-3.5 rounded-[4px] border border-[#231F20]/22 bg-[#FDFBF7] text-[16px] text-[#231F20] placeholder:text-[#6A615B]/60"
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
                        <div className="p-3 rounded-[4px] bg-[#F2ECE1] border border-[#283E30]/20 flex items-start gap-2 text-[13px] text-[#231F20]">
                          <MapPin className="w-4 h-4 mt-0.5 text-[#283E30] shrink-0" />
                          <div>
                            <p className="m-0 font-semibold text-[#283E30]">
                              Địa chỉ ghé bếp lấy trực tiếp:
                            </p>
                            <p className="m-0 mt-0.5 text-[#4A433F]">
                              {settings.district} ({settings.hours})
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Chọn phương thức thanh toán dự kiến */}
                      <div>
                        <span className="flex items-center gap-1.5 text-[14px] font-medium text-[#231F20] mb-1.5">
                          <CreditCard className="w-3.5 h-3.5 text-[#283E30]" />
                          <span>Thanh toán dự kiến</span>
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => setPaymentMethod('COD')}
                            className={`h-9.5 px-2.5 rounded-[4px] border text-[13px] font-medium cursor-pointer transition-colors ${
                              paymentMethod === 'COD'
                                ? 'bg-[#283E30]/12 border-[#283E30] text-[#283E30]'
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
                                ? 'bg-[#283E30]/12 border-[#283E30] text-[#283E30]'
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
                          Ghi chú cho bếp (không bắt buộc)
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

            {/* Chân Drawer cố định: Tổng tiền & 2 nút Chốt đơn Zalo / Facebook */}
            {items.length > 0 && (
              <div className="px-4 py-3.5 sm:px-6 sm:py-5 border-t border-[#231F20]/14 bg-[#FDFBF7] space-y-2.5 sm:space-y-3.5 shrink-0">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[14px] sm:text-[15px] font-medium text-[#4A433F]">
                    Tổng tạm tính ({totalQuantity} món)
                  </span>
                  <span className="price-num text-[19px] sm:text-[22px] font-semibold text-[#B83B2B] whitespace-nowrap">
                    {formatVND(totalAmount)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={Boolean(submittingChannel) || hasUnavailableItems}
                  onClick={() => handleCheckout('DIRECT')}
                  className="btn-step w-full inline-flex items-center justify-center gap-2 h-11 sm:h-12 px-4 rounded-[4px] bg-[#B83B2B] hover:bg-[#9A2E20] disabled:opacity-55 disabled:cursor-not-allowed text-[#FAF7F2] text-[14.5px] sm:text-[15.5px] font-semibold cursor-pointer border-0"
                >
                  {submittingChannel === 'DIRECT' ? (
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                  )}
                  <span>Xác nhận đặt đồ ăn ngay</span>
                </button>

                <div className="grid grid-cols-1 min-[370px]:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={Boolean(submittingChannel) || hasUnavailableItems}
                    onClick={() => handleCheckout('ZALO')}
                    className="btn-step inline-flex items-center justify-center gap-1.5 h-10 px-2.5 rounded-[4px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-55 disabled:cursor-not-allowed text-[#FAF7F2] text-[13px] sm:text-[13.5px] font-medium whitespace-nowrap cursor-pointer border-0"
                  >
                    {submittingChannel === 'ZALO' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>Đặt &amp; mở Zalo</span>
                  </button>

                  <button
                    type="button"
                    disabled={Boolean(submittingChannel) || hasUnavailableItems}
                    onClick={() => handleCheckout('FACEBOOK')}
                    className="btn-step inline-flex items-center justify-center gap-1.5 h-10 px-2.5 rounded-[4px] border border-[#231F20]/22 bg-[#FFFFFF] hover:bg-[#F2ECE1] disabled:opacity-55 disabled:cursor-not-allowed text-[#231F20] text-[13px] sm:text-[13.5px] font-medium whitespace-nowrap cursor-pointer"
                  >
                    {submittingChannel === 'FACEBOOK' ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    ) : (
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>Đặt &amp; mở Facebook</span>
                  </button>
                </div>

                <p className="m-0 text-[11.5px] sm:text-[12px] leading-[1.45] text-center text-[#6A615B]">
                  Hệ thống tự sao chép sẵn thông tin đặt món để bạn dán nhanh vào khung chat gửi bếp.
                </p>
              </div>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
