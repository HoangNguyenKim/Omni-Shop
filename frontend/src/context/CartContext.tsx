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

export interface FlyToken {
  id: number;
  imageUrl: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface CartContextValue {
  items: CartItem[];
  totalQuantity: number;
  totalAmount: number;
  isDrawerOpen: boolean;
  cartBumpKey: number;
  flyTokens: FlyToken[];
  cartButtonRef: RefObject<HTMLButtonElement | null>;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (
    product: Product,
    quantity?: number,
    sourceEl?: HTMLElement | null,
  ) => void;
  removeFlyToken: (id: number) => void;
  updateQuantity: (productId: number, quantity: number) => void;
  removeItem: (productId: number) => void;
  clearCart: () => void;
  syncCatalogProducts: (
    latestProducts: Product[],
    authoritative?: boolean,
  ) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadInitialCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is CartItem =>
        Boolean(
          entry &&
            typeof entry === 'object' &&
            'product' in entry &&
            'quantity' in entry &&
            typeof (entry as CartItem).product?.id === 'number' &&
            typeof (entry as CartItem).quantity === 'number' &&
            (entry as CartItem).quantity > 0,
        ),
    );
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadInitialCart);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [cartBumpKey, setCartBumpKey] = useState(0);
  const [flyTokens, setFlyTokens] = useState<FlyToken[]>([]);
  const cartButtonRef = useRef<HTMLButtonElement | null>(null);
  const nextFlyId = useRef(1);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Bỏ qua nếu trình duyệt chặn localStorage ở chế độ ẩn danh nghiêm ngặt
    }
  }, [items]);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const removeFlyToken = useCallback((id: number) => {
    setFlyTokens((prev) => prev.filter((t) => t.id !== id));
    setCartBumpKey((k) => k + 1);
  }, []);

  const addItem = useCallback(
    (product: Product, quantity = 1, sourceEl?: HTMLElement | null) => {
      if (!product.isAvailable) return;

      setItems((prev) => {
        const index = prev.findIndex((item) => item.product.id === product.id);
        if (index === -1) {
          return [...prev, { product, quantity: Math.min(99, quantity) }];
        }
        const next = [...prev];
        next[index] = {
          product,
          quantity: Math.min(99, next[index].quantity + quantity),
        };
        return next;
      });

      if (sourceEl && cartButtonRef.current && typeof window !== 'undefined') {
        const srcRect = sourceEl.getBoundingClientRect();
        const dstRect = cartButtonRef.current.getBoundingClientRect();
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
    },
    [],
  );

  const updateQuantity = useCallback((productId: number, quantity: number) => {
    setItems((prev) => {
      if (quantity <= 0) {
        return prev.filter((item) => item.product.id !== productId);
      }
      return prev.map((item) =>
        item.product.id === productId
          ? { ...item, quantity: Math.min(99, quantity) }
          : item,
      );
    });
  }, []);

  const removeItem = useCallback((productId: number) => {
    setItems((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const syncCatalogProducts = useCallback(
    (latestProducts: Product[], authoritative = false) => {
      if (!Array.isArray(latestProducts) || latestProducts.length === 0) return;
      const byId = new Map(latestProducts.map((p) => [p.id, p]));
      setItems((prev) => {
        let changed = false;
        const next = prev.map((entry) => {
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
          if (
            fresh.isAvailable !== entry.product.isAvailable ||
            fresh.price !== entry.product.price ||
            fresh.name !== entry.product.name ||
            fresh.weightOrUnit !== entry.product.weightOrUnit ||
            fresh.imageUrl !== entry.product.imageUrl ||
            fresh.badgeText !== entry.product.badgeText
          ) {
            changed = true;
            return { ...entry, product: fresh };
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

  const value = useMemo(
    () => ({
      items,
      totalQuantity,
      totalAmount,
      isDrawerOpen,
      cartBumpKey,
      flyTokens,
      cartButtonRef,
      openDrawer,
      closeDrawer,
      addItem,
      removeFlyToken,
      updateQuantity,
      removeItem,
      clearCart,
      syncCatalogProducts,
    }),
    [
      items,
      totalQuantity,
      totalAmount,
      isDrawerOpen,
      cartBumpKey,
      flyTokens,
      openDrawer,
      closeDrawer,
      addItem,
      removeFlyToken,
      updateQuantity,
      removeItem,
      clearCart,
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
