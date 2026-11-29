export const BRAND_CONFIG = {
  name: import.meta.env.VITE_BRAND_NAME || 'Ước Lễ Gia Truyền',
  subtitle:
    import.meta.env.VITE_BRAND_SUBTITLE || 'Giò Chả Lá Chuối & Nem Tôm Tươi',
  district:
    import.meta.env.VITE_SHOP_DISTRICT ||
    'Phố Huế, Quận Hai Bà Trưng, Hà Nội',
  hours:
    import.meta.env.VITE_SHOP_HOURS ||
    '05:30 – 20:00 mỗi ngày (Mẻ giò mới lúc 05:30 & 14:30)',
  hotline: import.meta.env.VITE_HOTLINE || '0909123456',
  zaloPhone: (import.meta.env.VITE_ZALO_PHONE || '0909123456').replace(
    /\D/g,
    '',
  ),
  fbPageId: import.meta.env.VITE_FB_PAGE_ID || 'giochauocle.official',
  apiUrl: (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, ''),
} as const;
