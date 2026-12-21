export const BRAND_CONFIG = {
  name: import.meta.env.VITE_BRAND_NAME || 'LENA LE',
  subtitle:
    import.meta.env.VITE_BRAND_SUBTITLE || 'Giò Chả & Nem Tôm Tươi',
  district:
    import.meta.env.VITE_SHOP_DISTRICT ||
    'A18TT18 Nguyễn Khuyến, Khu đô thị Văn Quán, Quận Hà Đông, Hà Nội',
  hours:
    import.meta.env.VITE_SHOP_HOURS ||
    '05:30 – 20:00 mỗi ngày (Mẻ giò mới lúc 05:30 & 14:30)',
  hotline: import.meta.env.VITE_HOTLINE || '0962835015',
  zaloPhone: (import.meta.env.VITE_ZALO_PHONE || '0962835015').replace(
    /\D/g,
    '',
  ),
  fbPageId: import.meta.env.VITE_FB_PAGE_ID || '61586199356576',
  apiUrl: (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, ''),
} as const;
