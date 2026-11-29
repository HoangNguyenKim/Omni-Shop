export type ContactChannel = 'ZALO' | 'FACEBOOK' | 'DIRECT';
export type OrderStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface Category {
  id: number;
  name: string;
  slug: string;
  displayOrder: number;
}

export interface Product {
  id: number;
  categoryId: number;
  category?: Category;
  name: string;
  slug: string;
  description: string;
  ingredients?: string | null;
  cookingGuide?: string | null;
  dippingNote?: string | null;
  storageNote?: string | null;
  badgeText?: string | null;
  weightOrUnit: string;
  price: number;
  imageUrl: string;
  isAvailable: boolean;
  isFeatured: boolean;
  createdAt?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface CreateOrderPayload {
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  note?: string;
  website?: string;
  contactChannel: ContactChannel;
  items: Array<{
    productId: number;
    quantity: number;
  }>;
}

export interface OrderItemResponse {
  id: number;
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
  subTotal: number;
}

export interface OrderResponse {
  id: number;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  shippingAddress: string;
  note: string | null;
  totalAmount: number;
  contactChannel: ContactChannel;
  status: OrderStatus;
  createdAt: string;
  items: OrderItemResponse[];
}

export interface HeroSlideConfig {
  id: string;
  eyebrow: string;
  titleLine1: string;
  titleLine2: string;
  lead: string;
  image: string;
  imageAlt: string;
}

export interface StatItemConfig {
  target: number;
  suffix: string;
  caption: string;
}

export interface SiteSettings {
  brandName: string;
  brandSubtitle: string;
  logoUrl: string;
  district: string;
  hours: string;
  closedDays: string;
  hotline: string;
  zaloPhone: string;
  fbPageId: string;
  sealText: string;
  heroSlides: HeroSlideConfig[];
  stats: StatItemConfig[];
  aboutTitleLine1: string;
  aboutTitleLine2: string;
  aboutLead1: string;
  aboutLead2: string;
  aboutBullets: string[];
  aboutImageUrl: string;
}
