import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import type { CartItem, Product } from '../types/shop';

const STORAGE_KEY = 'omnishop_cart_v1';
export const MAX_QTY_PER_LINE = 50;
export const MAX_TOTAL_CART_QTY = 100;
export const MAX_ITEM_NOTE_LENGTH = 200;

export interface FlyToken {
  id: number;
  imageUrl: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

export interface AddItemOptions {
  variantId?: string;
  variantLabel?: string;
  itemNote?: string;
}

export interface CartActionResult {
  ok: boolean;
  warning?: string;
}

export interface RemovedCartSnapshot {
  label: string;
  items: CartItem[];
}

interface CartContextValue {
  items: CartItem[];
  totalQuantity: number;
  totalAmount: number;
  isDrawerOpen: boolean;
  cartBumpKey: number;
  flyTokens: FlyToken[];
  cartButtonRef: RefObject<HTMLButtonElement | null>;
  cartNotice: string | null;
  lastRemoved: RemovedCartSnapshot | null;
  openDrawer: () => void;
  closeDrawer: () => void;
  clearCartNotice: () => void;
  addItem: (
    product: Product,
    quantity?: number,
    sourceEl?: HTMLElement | null,
    options?: AddItemOptions,
  ) => CartActionResult;
  removeFlyToken: (id: number) => void;
  updateQuantity: (lineKeyOrProductId: string | number, quantity: number) => CartActionResult;
  updateItemNote: (lineKey: string, note: string) => void;
  removeItem: (lineKeyOrProductId: string | number) => void;
  clearCart: (recordUndo?: boolean) => void;
  undoLastRemove: () => void;
  dismissUndo: () => void;
  acknowledgePriceChanges: () => void;
  syncCatalogProducts: (
    latestProducts: Product[],
    authoritative?: boolean,
  ) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function buildCartLineKey(
  productId: number,
  variantId?: string,
  itemNote?: string,
): string {
  const cleanVariant = (variantId ?? '').trim().toLowerCase() || 'default';
  const cleanNote = (itemNote ?? '').trim().slice(0, MAX_ITEM_NOTE_LENGTH).toLowerCase();
  return `${productId}::${cleanVariant}::${cleanNote}`;
}

function isValidProductShape(p: unknown): p is Product {
  if (!p || typeof p !== 'object') return false;
  const prod = p as Partial<Product>;
  return (
    typeof prod.id === 'number' &&
    Number.isFinite(prod.id) &&
    typeof prod.name === 'string' &&
    prod.name.trim().length > 0 &&
    typeof prod.price === 'number' &&
    Number.isFinite(prod.price) &&
    prod.price >= 0
  );
}

/**
 * Làm sạch & phục hồi dữ liệu giỏ hàng từ localStorage:
 * - Chống JSON hỏng, giá trị NaN/âm, số lượng vượt ngưỡng
 * - Tự nâng cấp dữ liệu giỏ phiên bản cũ chưa có lineKey
 * - Gộp các dòng trùng lineKey và giữ tổng giỏ trong giới hạn an toàn
 */
function sanitizeCartItems(rawList: unknown): CartItem[] {
  if (!Array.isArray(rawList)) return [];

  const merged = new Map<string, CartItem>();
  let runningTotal = 0;

  for (const raw of rawList) {
    if (!raw || typeof raw !== 'object') continue;
    const entry = raw as Partial<CartItem>;
    if (!isValidProductShape(entry.product)) continue;

    const rawQty = Number(entry.quantity);
    if (!Number.isFinite(rawQty) || rawQty <= 0) continue;

    const cleanNote =
      typeof entry.itemNote === 'string'
        ? entry.itemNote.trim().slice(0, MAX_ITEM_NOTE_LENGTH)
        : undefined;
    const cleanVariantId =
      typeof entry.variantId === 'string' && entry.variantId.trim()
        ? entry.variantId.trim()
        : undefined;
    const cleanVariantLabel =
      typeof entry.variantLabel === 'string' && entry.variantLabel.trim()
        ? entry.variantLabel.trim()
        : undefined;

    const lineKey =
      typeof entry.lineKey === 'string' && entry.lineKey.trim()
        ? entry.lineKey.trim()
        : buildCartLineKey(entry.product.id, cleanVariantId, cleanNote);

    const existing = merged.get(lineKey);
    const remainingBudget = Math.max(0, MAX_TOTAL_CART_QTY - runningTotal);
    if (remainingBudget <= 0) break;

    const addableQty = Math.min(
      Math.floor(rawQty),
      MAX_QTY_PER_LINE - (existing?.quantity ?? 0),
      remainingBudget,
    );
    if (addableQty <= 0) continue;

    runningTotal += addableQty;
    if (existing) {
      existing.quantity += addableQty;
    } else {
      merged.set(lineKey, {
        lineKey,
        product: {
          ...entry.product,
          price: Math.max(0, Math.round(Number(entry.product.price))),
          isAvailable: entry.product.isAvailable !== false,
        },
        quantity: addableQty,
        variantId: cleanVariantId,
        variantLabel: cleanVariantLabel,
        itemNote: cleanNote || undefined,
        priceChangedFrom:
          typeof entry.priceChangedFrom === 'number' &&
          Number.isFinite(entry.priceChangedFrom) &&
          entry.priceChangedFrom > 0
            ? entry.priceChangedFrom
            : undefined,
      });
    }
  }

  return Array.from(merged.values());
}

function loadInitialCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return sanitizeCartItems(JSON.parse(raw));
  } catch {
    return [];
  }
}

function matchEntry(entry: CartItem, keyOrId: string | number): boolean {
  if (typeof keyOrId === 'string') {
    return entry.lineKey === keyOrId;
  }
  return entry.product.id === keyOrId;
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadInitialCart);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [cartBumpKey, setCartBumpKey] = useState(0);
  const [flyTokens, setFlyTokens] = useState<FlyToken[]>([]);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [lastRemoved, setLastRemoved] = useState<RemovedCartSnapshot | null>(null);

  const cartButtonRef = useRef<HTMLButtonElement | null>(null);
  const nextFlyId = useRef(1);
  const undoTimerRef = useRef<number | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage ở chế độ ẩn danh nghiêm ngặt
    }
  }, [items]);

  // Đồng bộ giỏ hàng tức thì khi khách mở nhiều tab (VD: tab / và tab /menu)
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      try {
        const parsed = e.newValue ? JSON.parse(e.newValue) : [];
        setItems(sanitizeCartItems(parsed));
      } catch {
        // Ignore malformed external updates
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    return () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    };
  }, []);

  const recordUndoSnapshot = useCallback((snapshot: RemovedCartSnapshot) => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setLastRemoved(snapshot);
    undoTimerRef.current = window.setTimeout(() => {
      setLastRemoved(null);
      undoTimerRef.current = null;
    }, 6000);
  }, []);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
    setCartNotice(null);
  }, []);
  const clearCartNotice = useCallback(() => setCartNotice(null), []);

  const removeFlyToken = useCallback((id: number) => {
    setFlyTokens((prev) => prev.filter((t) => t.id !== id));
    setCartBumpKey((k) => k + 1);
  }, []);

  const addItem = useCallback(
    (
      product: Product,
      quantity = 1,
      sourceEl?: HTMLElement | null,
      options?: AddItemOptions,
    ): CartActionResult => {
      if (!product || !product.isAvailable) {
        const warning = 'Món này hiện tạm hết mẻ hôm nay, không thể thêm vào giỏ.';
        setCartNotice(warning);
        return { ok: false, warning };
      }

      const safeQty = Math.floor(Number(quantity));
      if (!Number.isFinite(safeQty) || safeQty <= 0) {
        const warning = 'Số lượng phải lớn hơn 0.';
        setCartNotice(warning);
        return { ok: false, warning };
      }

      const cleanNote = options?.itemNote?.trim().slice(0, MAX_ITEM_NOTE_LENGTH) || undefined;
      const cleanVariantId = options?.variantId?.trim() || undefined;
      const cleanVariantLabel = options?.variantLabel?.trim() || undefined;
      const lineKey = buildCartLineKey(product.id, cleanVariantId, cleanNote);

      const currentItems = itemsRef.current;
      const currentTotal = currentItems.reduce((sum, i) => sum + i.quantity, 0);
      const existing = currentItems.find((i) => i.lineKey === lineKey);
      const existingQty = existing?.quantity ?? 0;

      const remainingLine = MAX_QTY_PER_LINE - existingQty;
      const remainingTotal = MAX_TOTAL_CART_QTY - currentTotal;
      const allowedAdd = Math.min(safeQty, remainingLine, remainingTotal);

      if (allowedAdd <= 0) {
        const warning =
          remainingTotal <= 0
            ? `Giỏ hàng đạt tối đa ${MAX_TOTAL_CART_QTY} phần/đơn. Đơn số lượng lớn vui lòng gửi ở mục Đặt mâm cỗ.`
            : `Mỗi món đặt tối đa ${MAX_QTY_PER_LINE} phần trong 1 đơn lẻ. Đơn lớn hơn vui lòng liên hệ bếp giữ mẻ riêng.`;
        setCartNotice(warning);
        return { ok: false, warning };
      }

      let warning: string | undefined;
      if (allowedAdd < safeQty) {
        warning = `Đã thêm ${allowedAdd} phần (chạm mức tối đa ${MAX_QTY_PER_LINE} phần/món hoặc ${MAX_TOTAL_CART_QTY} phần/đơn).`;
        setCartNotice(warning);
      } else {
        setCartNotice(null);
      }

      setItems((prev) => {
        const idx = prev.findIndex((i) => i.lineKey === lineKey);
        if (idx === -1) {
          return [
            ...prev,
            {
              lineKey,
              product,
              quantity: allowedAdd,
              variantId: cleanVariantId,
              variantLabel: cleanVariantLabel,
              itemNote: cleanNote,
            },
          ];
        }
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          product,
          quantity: next[idx].quantity + allowedAdd,
        };
        return next;
      });

      if (sourceEl && cartButtonRef.current && typeof window !== 'undefined') {
        const srcRect = sourceEl.getBoundingClientRect();
        const dstRect = cartButtonRef.current.getBoundingClientRect();
        if (dstRect.width > 0 && dstRect.height > 0) {
          const id = nextFlyId.current++;
          setFlyTokens((prev) => [
            ...prev,
            {
              id,
              imageUrl: product.imageUrl,
              startX: srcRect.left + srcRect.width / 2,
              startY: srcRect.top + srcRect.height / 2,
              endX: dstRect.left + dstRect.width / 2,
              endY: dstRect.top + dstRect.height / 2,
            },
          ]);
        } else {
          setCartBumpKey((k) => k + 1);
        }
      } else {
        setCartBumpKey((k) => k + 1);
      }

      return { ok: true, warning };
    },
    [],
  );

  const updateQuantity = useCallback(
    (lineKeyOrProductId: string | number, quantity: number): CartActionResult => {
      const currentItems = itemsRef.current;
      const target = currentItems.find((item) =>
        matchEntry(item, lineKeyOrProductId),
      );
      if (!target) return { ok: false };

      const safeQty = Math.floor(Number(quantity));
      if (!Number.isFinite(safeQty)) return { ok: false };

      if (safeQty <= 0) {
        recordUndoSnapshot({
          label: `Đã gỡ "${target.product.name}" khỏi giỏ hàng`,
          items: [target],
        });
        setItems((prev) =>
          prev.filter((item) => item.lineKey !== target.lineKey),
        );
        setCartNotice(null);
        return { ok: true };
      }

      if (!target.product.isAvailable && safeQty > target.quantity) {
        const warning = 'Món này đang tạm hết mẻ, không thể tăng thêm số lượng.';
        setCartNotice(warning);
        return { ok: false, warning };
      }

      const otherTotal = currentItems
        .filter((item) => item.lineKey !== target.lineKey)
        .reduce((sum, item) => sum + item.quantity, 0);

      const maxAllowed = Math.min(
        MAX_QTY_PER_LINE,
        Math.max(0, MAX_TOTAL_CART_QTY - otherTotal),
      );

      if (safeQty > maxAllowed) {
        const warning =
          otherTotal + safeQty > MAX_TOTAL_CART_QTY
            ? `Tổng giỏ hàng tối đa ${MAX_TOTAL_CART_QTY} phần/đơn lẻ. Đơn số lượng lớn vui lòng đặt ở mục Đặt mâm cỗ.`
            : `Mỗi món tối đa ${MAX_QTY_PER_LINE} phần/đơn lẻ.`;
        setCartNotice(warning);
        setItems((prev) =>
          prev.map((item) =>
            item.lineKey === target.lineKey
              ? { ...item, quantity: Math.max(1, maxAllowed) }
              : item,
          ),
        );
        return { ok: false, warning };
      }

      setCartNotice(null);
      setItems((prev) =>
        prev.map((item) =>
          item.lineKey === target.lineKey ? { ...item, quantity: safeQty } : item,
        ),
      );
      return { ok: true };
    },
    [recordUndoSnapshot],
  );

  const updateItemNote = useCallback((lineKey: string, note: string) => {
    const cleanNote = note.trim().slice(0, MAX_ITEM_NOTE_LENGTH) || undefined;
    setItems((prev) =>
      prev.map((item) =>
        item.lineKey === lineKey ? { ...item, itemNote: cleanNote } : item,
      ),
    );
  }, []);

  const removeItem = useCallback(
    (lineKeyOrProductId: string | number) => {
      const removed = itemsRef.current.filter((item) =>
        matchEntry(item, lineKeyOrProductId),
      );
      if (removed.length > 0) {
        recordUndoSnapshot({
          label:
            removed.length === 1
              ? `Đã gỡ "${removed[0].product.name}" khỏi giỏ hàng`
              : `Đã gỡ ${removed.length} món khỏi giỏ hàng`,
          items: removed,
        });
      }
      setItems((prev) =>
        prev.filter((item) => !matchEntry(item, lineKeyOrProductId)),
      );
      setCartNotice(null);
    },
    [recordUndoSnapshot],
  );

  const clearCart = useCallback(
    (recordUndo = false) => {
      if (recordUndo && itemsRef.current.length > 0) {
        recordUndoSnapshot({
          label: `Đã xóa toàn bộ ${itemsRef.current.length} món trong giỏ`,
          items: itemsRef.current,
        });
      } else {
        setLastRemoved(null);
      }
      setItems([]);
      setCartNotice(null);
    },
    [recordUndoSnapshot],
  );

  const undoLastRemove = useCallback(() => {
    if (!lastRemoved || lastRemoved.items.length === 0) return;
    setItems((prev) => sanitizeCartItems([...prev, ...lastRemoved.items]));
    setLastRemoved(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setCartNotice(null);
  }, [lastRemoved]);

  const dismissUndo = useCallback(() => {
    setLastRemoved(null);
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  const acknowledgePriceChanges = useCallback(() => {
    setItems((prev) =>
      prev.map((item) =>
        item.priceChangedFrom !== undefined
          ? { ...item, priceChangedFrom: undefined }
          : item,
      ),
    );
  }, []);

  const syncCatalogProducts = useCallback(
    (latestProducts: Product[], authoritative = false) => {
      if (!Array.isArray(latestProducts) || latestProducts.length === 0) return;
      const byId = new Map(latestProducts.map((p) => [p.id, p]));
      setItems((prev) => {
        let changed = false;
        const next = prev.map((entry) => {
          // Không ghi đè các món demo từ trang /menu (ID >= 10000)
          if (entry.product.id >= 10000) return entry;

          const fresh = byId.get(entry.product.id);
          if (!fresh) {
            if (authoritative && entry.product.isAvailable) {
              changed = true;
              return {
                ...entry,
                product: { ...entry.product, isAvailable: false },
              };
            }
            return entry;
          }

          const priceChanged = Number(fresh.price) !== Number(entry.product.price);
          if (
            fresh.isAvailable !== entry.product.isAvailable ||
            priceChanged ||
            fresh.name !== entry.product.name ||
            fresh.weightOrUnit !== entry.product.weightOrUnit ||
            fresh.imageUrl !== entry.product.imageUrl ||
            fresh.badgeText !== entry.product.badgeText
          ) {
            changed = true;
            return {
              ...entry,
              product: fresh,
              priceChangedFrom: priceChanged
                ? entry.priceChangedFrom ?? entry.product.price
                : entry.priceChangedFrom,
            };
          }
          return entry;
        });
        return changed ? next : prev;
      });
    },
    [],
  );

  const totalQuantity = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const totalAmount = useMemo(
    () =>
      items.reduce(
        (sum, item) => sum + Number(item.product.price) * item.quantity,
        0,
      ),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalQuantity,
      totalAmount,
      isDrawerOpen,
      cartBumpKey,
      flyTokens,
      cartButtonRef,
      cartNotice,
      lastRemoved,
      openDrawer,
      closeDrawer,
      clearCartNotice,
      addItem,
      removeFlyToken,
      updateQuantity,
      updateItemNote,
      removeItem,
      clearCart,
      undoLastRemove,
      dismissUndo,
      acknowledgePriceChanges,
      syncCatalogProducts,
    }),
    [
      items,
      totalQuantity,
      totalAmount,
      isDrawerOpen,
      cartBumpKey,
      flyTokens,
      cartNotice,
      lastRemoved,
      openDrawer,
      closeDrawer,
      clearCartNotice,
      addItem,
      removeFlyToken,
      updateQuantity,
      updateItemNote,
      removeItem,
      clearCart,
      undoLastRemove,
      dismissUndo,
      acknowledgePriceChanges,
      syncCatalogProducts,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart phải được dùng bên trong <CartProvider>.');
  }
  return ctx;
}
