import { BRAND_CONFIG } from '../config/brand';
import {
  FALLBACK_CATEGORIES,
  FALLBACK_PRODUCTS,
  FALLBACK_SITE_SETTINGS,
  normalizeSiteSettings,
} from '../data/fallbackCatalog';
import type {
  CartItem,
  Category,
  CreateOrderPayload,
  OrderResponse,
  Product,
  SiteSettings,
} from '../types/shop';

export interface CatalogResult<T> {
  data: T;
  fromFallback: boolean;
}

const IS_STANDALONE_DEMO = import.meta.env.VITE_STANDALONE_DEMO === 'true';
const CAN_USE_LOCAL_FALLBACK = import.meta.env.DEV || IS_STANDALONE_DEMO;

const DEV_SETTINGS_KEY = 'omnishop_dev_settings_v1';
const DEV_PRODUCTS_KEY = 'omnishop_dev_products_v1';
const DEV_CATEGORIES_KEY = 'omnishop_dev_categories_v1';
const DEV_SESSION_KEY = 'omnishop_dev_session_v1';
const DEV_PW_KEY = 'omnishop_dev_pw_v1';

const DEFAULT_DEV_USERNAME = 'admin';
const DEFAULT_DEV_PASSWORD = 'Admin@123456';
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface DevSession {
  username: string;
  expiresAt: number;
}

class BackendUnreachableError extends Error {
  constructor(message = 'Không thể kết nối máy chủ Backend.') {
    super(message);
    this.name = 'BackendUnreachableError';
  }
}

function readLocalJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeLocalJson(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error(
      'Bộ nhớ trình duyệt tạm đầy khi lưu dữ liệu xem trước. Vui lòng chọn ảnh nhẹ hơn hoặc kết nối Backend SQL Server.',
    );
  }
}

function getDevCategories(): Category[] {
  const stored = readLocalJson<Category[]>(DEV_CATEGORIES_KEY);
  const list = Array.isArray(stored)
    ? stored
    : FALLBACK_CATEGORIES.map((c) => ({ ...c }));
  return [...list].sort(
    (a, b) => a.displayOrder - b.displayOrder || a.id - b.id,
  );
}

function getDevProducts(): Product[] {
  const stored = readLocalJson<Product[]>(DEV_PRODUCTS_KEY);
  const list = Array.isArray(stored)
    ? stored
    : FALLBACK_PRODUCTS.map((p) => ({ ...p }));
  return [...list].sort(
    (a, b) =>
      Number(b.isAvailable) - Number(a.isAvailable) ||
      Number(b.isFeatured) - Number(a.isFeatured) ||
      a.id - b.id,
  );
}

export function getDevStoredSettings(): SiteSettings | null {
  if (!CAN_USE_LOCAL_FALLBACK) return null;
  const stored = readLocalJson<Partial<SiteSettings>>(DEV_SETTINGS_KEY);
  return stored ? normalizeSiteSettings(stored) : null;
}

function getActiveDevSession(): DevSession | null {
  if (!CAN_USE_LOCAL_FALLBACK || typeof window === 'undefined') return null;
  const session = readLocalJson<DevSession>(DEV_SESSION_KEY);
  if (
    !session ||
    typeof session.username !== 'string' ||
    typeof session.expiresAt !== 'number' ||
    session.expiresAt <= Date.now()
  ) {
    try {
      window.localStorage.removeItem(DEV_SESSION_KEY);
    } catch {
      // ignore
    }
    return null;
  }
  return session;
}

function requireDevSession(): DevSession {
  const session = getActiveDevSession();
  if (!session) {
    throw new Error('Phiên đăng nhập quản trị đã hết hạn. Vui lòng đăng nhập lại.');
  }
  return session;
}

async function parseHttpError(
  res: Response,
  fallbackMessage: string,
): Promise<Error> {
  let errorMessage = fallbackMessage;
  try {
    const errBody = (await res.json()) as {
      message?: string | string[];
    };
    if (Array.isArray(errBody.message) && errBody.message.length > 0) {
      errorMessage = errBody.message[0];
    } else if (typeof errBody.message === 'string' && errBody.message.trim()) {
      errorMessage = errBody.message;
    }
  } catch {
    // Giữ thông báo mặc định
  }
  return new Error(errorMessage);
}

async function fetchWithBackendDetection(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  if (IS_STANDALONE_DEMO) {
    throw new BackendUnreachableError();
  }

  let res: Response;
  try {
    res = await fetch(`${BRAND_CONFIG.apiUrl}${path}`, {
      credentials: 'include',
      ...init,
    });
  } catch {
    throw new BackendUnreachableError();
  }

  // Khi chưa chạy Backend (proxy Vite dev trả 500/502/504 hoặc preview trả 404/405 HTML/text không phải JSON)
  const contentType = res.headers.get('content-type') || '';
  if (
    (res.status >= 500 || res.status === 404 || res.status === 405) &&
    !contentType.toLowerCase().includes('application/json')
  ) {
    throw new BackendUnreachableError();
  }

  return res;
}

function sanitizeProductPayload(
  data: Partial<Product>,
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  if (data.categoryId !== undefined) clean.categoryId = Number(data.categoryId);
  if (data.name !== undefined) clean.name = data.name;
  if (data.slug !== undefined) clean.slug = data.slug;
  if (data.description !== undefined) clean.description = data.description;
  if (data.ingredients !== undefined) clean.ingredients = data.ingredients;
  if (data.cookingGuide !== undefined) clean.cookingGuide = data.cookingGuide;
  if (data.dippingNote !== undefined) clean.dippingNote = data.dippingNote;
  if (data.storageNote !== undefined) clean.storageNote = data.storageNote;
  if (data.badgeText !== undefined) clean.badgeText = data.badgeText;
  if (data.weightOrUnit !== undefined) clean.weightOrUnit = data.weightOrUnit;
  if (data.price !== undefined) clean.price = Number(data.price);
  if (data.imageUrl !== undefined) clean.imageUrl = data.imageUrl;
  if (data.detailImageUrl !== undefined) clean.detailImageUrl = data.detailImageUrl;
  if (data.isAvailable !== undefined) clean.isAvailable = Boolean(data.isAvailable);
  if (data.isFeatured !== undefined) clean.isFeatured = Boolean(data.isFeatured);
  return clean;
}

async function hasValidImageSignature(file: File): Promise<boolean> {
  try {
    const buf = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const isJpeg =
      buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng =
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a;
    const isWebp =
      buf.length >= 12 &&
      buf[0] === 0x52 &&
      buf[1] === 0x49 &&
      buf[2] === 0x46 &&
      buf[3] === 0x46 &&
      buf[8] === 0x57 &&
      buf[9] === 0x45 &&
      buf[10] === 0x42 &&
      buf[11] === 0x50;
    return isJpeg || isPng || isWebp;
  } catch {
    return false;
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
      }
    };
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh đã chọn.'));
    reader.readAsDataURL(file);
  });
}

export async function fetchSiteSettings(): Promise<CatalogResult<SiteSettings>> {
  try {
    const res = await fetchWithBackendDetection('/settings');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = (await res.json()) as Partial<SiteSettings>;
    return { data: normalizeSiteSettings(raw), fromFallback: false };
  } catch {
    const devStored = getDevStoredSettings();
    if (devStored) {
      return { data: devStored, fromFallback: true };
    }
    return {
      data: normalizeSiteSettings(FALLBACK_SITE_SETTINGS),
      fromFallback: true,
    };
  }
}

export async function fetchCategories(): Promise<CatalogResult<Category[]>> {
  try {
    const res = await fetchWithBackendDetection('/categories');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Category[];
    return { data, fromFallback: false };
  } catch {
    const fallback = CAN_USE_LOCAL_FALLBACK
      ? getDevCategories()
      : FALLBACK_CATEGORIES;
    return { data: fallback, fromFallback: true };
  }
}

export async function fetchProducts(
  categoryId?: number | null,
): Promise<CatalogResult<Product[]>> {
  const query = categoryId ? `?categoryId=${categoryId}` : '';
  try {
    const res = await fetchWithBackendDetection(`/products${query}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as Product[];
    return { data, fromFallback: false };
  } catch {
    const baseList = CAN_USE_LOCAL_FALLBACK ? getDevProducts() : FALLBACK_PRODUCTS;
    const filtered = categoryId
      ? baseList.filter((p) => p.categoryId === categoryId)
      : baseList;
    return { data: filtered, fromFallback: true };
  }
}

function buildOfflineFallbackOrder(
  payload: CreateOrderPayload,
  cartItems: CartItem[],
): OrderResponse {
  const now = new Date();
  const stamp = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate(),
  ).padStart(2, '0')}`;
  const randomSuffix = Math.random().toString(36).slice(2, 5).toUpperCase();
  const orderCode = `DH-${stamp}-WEB-${randomSuffix}`;

  let totalAmount = 0;
  const orderItems = payload.items.map((item, idx) => {
    const cartEntry =
      cartItems[idx] ?? cartItems.find((c) => c.product.id === item.productId);
    const prod = cartEntry?.product;
    const unitPrice = prod ? Number(prod.price) : 0;
    const subTotal = unitPrice * item.quantity;
    totalAmount += subTotal;
    const unitLabel = cartEntry?.variantLabel || prod?.weightOrUnit || '';
    const noteSuffix = cartEntry?.itemNote?.trim()
      ? ` [Ghi chú: ${cartEntry.itemNote.trim()}]`
      : '';
    return {
      id: idx + 1,
      productId: item.productId,
      productName: prod
        ? `${prod.name}${unitLabel ? ` (${unitLabel})` : ''}${noteSuffix}`
        : `Món #${item.productId}`,
      quantity: item.quantity,
      unitPrice,
      subTotal,
    };
  });

  return {
    id: Date.now(),
    orderCode,
    customerName: payload.customerName,
    customerPhone: payload.customerPhone,
    shippingAddress: payload.shippingAddress,
    note: payload.note ?? null,
    totalAmount,
    contactChannel: payload.contactChannel,
    status: 'PENDING',
    createdAt: now.toISOString(),
    items: orderItems,
  };
}

export async function submitOrder(
  payload: CreateOrderPayload,
  cartItems: CartItem[] = [],
): Promise<OrderResponse & { savedOffline?: boolean }> {
  // Nếu giỏ có món demo từ trang /menu (ID >= 10000) hoặc trình duyệt đang mất mạng,
  // tạo phiếu đơn cục bộ đầy đủ kèm quy cách & ghi chú món để khách vẫn chốt gửi Zalo/FB mượt mà.
  const hasDemoMenuItems = cartItems.some((c) => c.product.id >= 10000);
  if (hasDemoMenuItems || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return {
      ...buildOfflineFallbackOrder(payload, cartItems),
      savedOffline: true,
    };
  }

  try {
    const res = await fetchWithBackendDetection('/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      throw await parseHttpError(
        res,
        'Không thể ghi nhận đơn hàng lúc này. Vui lòng kiểm tra lại thông tin đặt món.',
      );
    }

    return (await res.json()) as OrderResponse;
  } catch (err) {
    if (err instanceof BackendUnreachableError && cartItems.length > 0) {
      return {
        ...buildOfflineFallbackOrder(payload, cartItems),
        savedOffline: true,
      };
    }
    if (err instanceof BackendUnreachableError) {
      throw new Error(
        'Không kết nối được máy chủ đặt hàng. Hãy kiểm tra lại địa chỉ web (http://localhost:9999) hoặc thử lại sau giây lát.',
      );
    }
    throw err;
  }
}

export async function adminGetMe(): Promise<{
  authenticated: boolean;
  username?: string;
  offlineDemo?: boolean;
}> {
  try {
    const res = await fetchWithBackendDetection('/admin/auth/me');
    if (res.status === 401 || res.status === 403) {
      return { authenticated: false, offlineDemo: false };
    }
    if (!res.ok) {
      throw await parseHttpError(
        res,
        'Không thể kiểm tra phiên đăng nhập quản trị.',
      );
    }
    const body = (await res.json()) as {
      authenticated?: boolean;
      username?: string;
    };
    return {
      authenticated: Boolean(body.authenticated),
      username: body.username,
      offlineDemo: false,
    };
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      const session = getActiveDevSession();
      if (session) {
        return {
          authenticated: true,
          username: session.username,
          offlineDemo: true,
        };
      }
      return { authenticated: false, offlineDemo: true };
    }
    throw err;
  }
}

export async function adminLogin(
  username: string,
  password: string,
): Promise<{ username: string; offlineDemo?: boolean }> {
  try {
    const res = await fetchWithBackendDetection('/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) {
      throw await parseHttpError(
        res,
        'Tên đăng nhập hoặc mật khẩu không chính xác.',
      );
    }
    const body = (await res.json()) as { username?: string };
    return { username: body.username || username.trim(), offlineDemo: false };
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      const expectedPw =
        (typeof window !== 'undefined' &&
          window.localStorage.getItem(DEV_PW_KEY)) ||
        DEFAULT_DEV_PASSWORD;
      if (
        username.trim() !== DEFAULT_DEV_USERNAME ||
        password !== expectedPw
      ) {
        throw new Error(
          'Tên đăng nhập hoặc mật khẩu chưa đúng (Chế độ xem trước nội bộ mặc định: admin / Admin@123456).',
        );
      }
      const session: DevSession = {
        username: DEFAULT_DEV_USERNAME,
        expiresAt: Date.now() + 2 * 3600 * 1000,
      };
      writeLocalJson(DEV_SESSION_KEY, session);
      return { username: DEFAULT_DEV_USERNAME, offlineDemo: true };
    }
    throw err;
  }
}

export async function adminLogout(): Promise<void> {
  if (CAN_USE_LOCAL_FALLBACK && typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(DEV_SESSION_KEY);
    } catch {
      // ignore
    }
  }

  try {
    const res = await fetchWithBackendDetection('/admin/auth/logout', {
      method: 'POST',
    });
    if (!res.ok) {
      throw await parseHttpError(res, 'Không thể đăng xuất lúc này.');
    }
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      return;
    }
    throw err;
  }
}

export async function adminChangePassword(
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  try {
    const res = await fetchWithBackendDetection('/admin/auth/password', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    if (!res.ok) {
      throw await parseHttpError(
        res,
        'Không thể đổi mật khẩu. Vui lòng kiểm tra lại mật khẩu hiện tại.',
      );
    }
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      const storedPw =
        (typeof window !== 'undefined' &&
          window.localStorage.getItem(DEV_PW_KEY)) ||
        DEFAULT_DEV_PASSWORD;
      if (currentPassword !== storedPw) {
        throw new Error('Mật khẩu hiện tại không chính xác.');
      }
      if (newPassword.trim().length < 8) {
        throw new Error('Mật khẩu mới cần có ít nhất 8 ký tự.');
      }
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(DEV_PW_KEY, newPassword);
      }
      return;
    }
    throw err;
  }
}

export async function adminSaveSettings(
  settings: SiteSettings,
): Promise<SiteSettings> {
  const normalizedInput = normalizeSiteSettings(settings);

  try {
    const res = await fetchWithBackendDetection('/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(normalizedInput),
    });
    if (!res.ok) {
      throw await parseHttpError(res, 'Không thể lưu thiết lập giao diện.');
    }
    const saved = normalizeSiteSettings(
      (await res.json()) as Partial<SiteSettings>,
    );
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent<SiteSettings>('omnishop-settings-saved', {
          detail: saved,
        }),
      );
    }
    return saved;
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      writeLocalJson(DEV_SETTINGS_KEY, normalizedInput);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent<SiteSettings>('omnishop-settings-saved', {
            detail: normalizedInput,
          }),
        );
      }
      return normalizedInput;
    }
    throw err;
  }
}

export async function adminUploadImage(file: File): Promise<{ url: string }> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Tệp ảnh vượt quá giới hạn 5MB. Vui lòng chọn ảnh nhẹ hơn.');
  }

  try {
    const formData = new FormData();
    formData.append('file', file);
    const res = await fetchWithBackendDetection('/admin/upload', {
      method: 'POST',
      body: formData,
    });
    if (!res.ok) {
      throw await parseHttpError(
        res,
        'Không thể tải ảnh lên. Chỉ chấp nhận ảnh JPG, PNG hoặc WebP tối đa 5MB.',
      );
    }
    return (await res.json()) as { url: string };
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      if (
        !ALLOWED_IMAGE_TYPES.has(file.type) ||
        !(await hasValidImageSignature(file))
      ) {
        throw new Error(
          'Định dạng tệp không hợp lệ. Chỉ chấp nhận ảnh thật JPG, PNG hoặc WebP (tối đa 5MB).',
        );
      }
      const dataUrl = await readFileAsDataUrl(file);
      return { url: dataUrl };
    }
    throw err;
  }
}

export async function adminFetchProducts(): Promise<CatalogResult<Product[]>> {
  try {
    const res = await fetchWithBackendDetection('/admin/products');
    if (!res.ok) {
      throw await parseHttpError(res, 'Không thể tải danh sách món ăn.');
    }
    const data = (await res.json()) as Product[];
    return { data, fromFallback: false };
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      return { data: getDevProducts(), fromFallback: true };
    }
    throw err;
  }
}

export async function adminCreateProduct(
  data: Omit<Product, 'id' | 'createdAt' | 'category'>,
): Promise<Product> {
  try {
    const res = await fetchWithBackendDetection('/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sanitizeProductPayload(data)),
    });
    if (!res.ok) {
      throw await parseHttpError(res, 'Không thể thêm món mới.');
    }
    return (await res.json()) as Product;
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      const existing = getDevProducts();
      const nextId = existing.reduce((max, p) => Math.max(max, p.id), 0) + 1;
      const created: Product = {
        ...data,
        id: nextId,
        price: Number(data.price),
        categoryId: Number(data.categoryId),
        createdAt: new Date().toISOString(),
      };
      writeLocalJson(DEV_PRODUCTS_KEY, [...existing, created]);
      return created;
    }
    throw err;
  }
}

export async function adminUpdateProduct(
  id: number,
  data: Partial<Product>,
): Promise<Product> {
  try {
    const res = await fetchWithBackendDetection(`/admin/products/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sanitizeProductPayload(data)),
    });
    if (!res.ok) {
      throw await parseHttpError(res, 'Không thể cập nhật thông tin món ăn.');
    }
    return (await res.json()) as Product;
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      const existing = getDevProducts();
      const idx = existing.findIndex((p) => p.id === id);
      if (idx === -1) {
        throw new Error('Không tìm thấy món ăn cần cập nhật.');
      }
      const updated: Product = {
        ...existing[idx],
        ...data,
        id,
        price:
          data.price !== undefined ? Number(data.price) : existing[idx].price,
        categoryId:
          data.categoryId !== undefined
            ? Number(data.categoryId)
            : existing[idx].categoryId,
      };
      const nextList = [...existing];
      nextList[idx] = updated;
      writeLocalJson(DEV_PRODUCTS_KEY, nextList);
      return updated;
    }
    throw err;
  }
}

export async function adminDeleteProduct(id: number): Promise<void> {
  try {
    const res = await fetchWithBackendDetection(`/admin/products/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw await parseHttpError(res, 'Không thể xóa món ăn này.');
    }
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      const existing = getDevProducts();
      writeLocalJson(
        DEV_PRODUCTS_KEY,
        existing.filter((p) => p.id !== id),
      );
      return;
    }
    throw err;
  }
}

export async function adminCreateCategory(data: {
  name: string;
  slug: string;
  displayOrder: number;
}): Promise<Category> {
  try {
    const res = await fetchWithBackendDetection('/admin/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: data.name,
        slug: data.slug,
        displayOrder: Number(data.displayOrder),
      }),
    });
    if (!res.ok) {
      throw await parseHttpError(res, 'Không thể tạo nhóm thực đơn mới.');
    }
    return (await res.json()) as Category;
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      const existing = getDevCategories();
      const nextId = existing.reduce((max, c) => Math.max(max, c.id), 0) + 1;
      const created: Category = {
        id: nextId,
        name: data.name,
        slug: data.slug,
        displayOrder: Number(data.displayOrder),
      };
      writeLocalJson(DEV_CATEGORIES_KEY, [...existing, created]);
      return created;
    }
    throw err;
  }
}

export async function adminUpdateCategory(
  id: number,
  data: Partial<Category>,
): Promise<Category> {
  const payload: Record<string, unknown> = {};
  if (data.name !== undefined) payload.name = data.name;
  if (data.slug !== undefined) payload.slug = data.slug;
  if (data.displayOrder !== undefined) {
    payload.displayOrder = Number(data.displayOrder);
  }

  try {
    const res = await fetchWithBackendDetection(`/admin/categories/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw await parseHttpError(res, 'Không thể cập nhật nhóm thực đơn.');
    }
    return (await res.json()) as Category;
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      const existing = getDevCategories();
      const idx = existing.findIndex((c) => c.id === id);
      if (idx === -1) {
        throw new Error('Không tìm thấy nhóm thực đơn cần cập nhật.');
      }
      const updated: Category = {
        ...existing[idx],
        ...data,
        id,
        displayOrder:
          data.displayOrder !== undefined
            ? Number(data.displayOrder)
            : existing[idx].displayOrder,
      };
      const nextList = [...existing];
      nextList[idx] = updated;
      writeLocalJson(DEV_CATEGORIES_KEY, nextList);
      return updated;
    }
    throw err;
  }
}

export async function adminDeleteCategory(id: number): Promise<void> {
  try {
    const res = await fetchWithBackendDetection(`/admin/categories/${id}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw await parseHttpError(
        res,
        'Không thể xóa nhóm đang chứa món ăn. Vui lòng chuyển hoặc xóa món trước.',
      );
    }
  } catch (err) {
    if (CAN_USE_LOCAL_FALLBACK && err instanceof BackendUnreachableError) {
      requireDevSession();
      const products = getDevProducts();
      if (products.some((p) => p.categoryId === id)) {
        throw new Error(
          'Không thể xóa nhóm đang chứa món ăn. Vui lòng chuyển hoặc xóa món trước.',
        );
      }
      const existing = getDevCategories();
      writeLocalJson(
        DEV_CATEGORIES_KEY,
        existing.filter((c) => c.id !== id),
      );
      return;
    }
    throw err;
  }
}
