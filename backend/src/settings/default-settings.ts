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

export interface SiteSettingsPayload {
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

export const STOREFRONT_SETTING_KEY = 'storefront';

export const DEFAULT_SITE_SETTINGS: SiteSettingsPayload = {
  brandName: 'Ước Lễ Gia Truyền',
  brandSubtitle: 'Giò Chả Lá Chuối & Nem Tôm Tươi',
  logoUrl: '',
  district: 'Phố Huế, Quận Hai Bà Trưng, Hà Nội',
  hours: '05:30 – 20:00 mỗi ngày (Mẻ giò mới lúc 05:30 & 14:30)',
  closedDays: 'Mở cửa tất cả các ngày trong tuần · Nghỉ mùng 1–3 Tết',
  hotline: '0909123456',
  zaloPhone: '0909123456',
  fbPageId: 'giochauocle.official',
  sealText: 'LÀM TƯƠI MỖI SÁNG · GÓI LÁ CHUỐI · ',
  heroSlides: [
    {
      id: 'fresh-batch',
      eyebrow: 'Bếp giò chả & nem tươi làm sớm mỗi sáng',
      titleLine1: 'Chỉ giao giò chả',
      titleLine2: 'làm mới trong ngày',
      lead: 'Thịt nạc đùi mổ ấm lúc 4 giờ sáng giã cùng nước mắm cốt cá cơm, gói hai lớp lá chuối hột. Mẻ trong ngày không để tồn sang hôm sau.',
      image: '/images/products/hero-mam-gio-cha.jpg',
      imageAlt: 'Mâm giò lụa lá chuối, bánh chưng và dưa món truyền thống',
    },
    {
      id: 'fresh-shrimp-rolls',
      eyebrow: 'Cuốn sẵn từ tôm đất sông tươi bóc vỏ chừa đuôi',
      titleLine1: 'Nem tôm chưa rán',
      titleLine2: 'thả chảo 6 phút giòn rụm',
      lead: 'Mỗi hộp nem được lót sẵn màng chống dính sạch sẽ, giao túi giữ nhiệt đá gel tận cửa để bữa cơm chiều bận rộn vẫn nóng giòn chuẩn vị.',
      image: '/images/products/nem-tom-chua-ran.jpg',
      imageAlt: 'Khay tre lá chuối xếp nem tôm đất cuốn tươi chưa rán',
    },
  ],
  stats: [
    {
      target: 18,
      suffix: ' năm',
      caption: 'Giữ nghề giò chả gia truyền',
    },
    {
      target: 8,
      suffix: ' món',
      caption: 'Làm tươi & cuốn mới mỗi ngày',
    },
    {
      target: 4,
      suffix: ' giờ sáng',
      caption: 'Tuyển thịt nạc đùi còn ấm dẻo',
    },
    {
      target: 100,
      suffix: '%',
      caption: 'Không hàn the · bán trong ngày',
    },
  ],
  aboutTitleLine1: 'Quết thật kỹ từ thịt ấm,',
  aboutTitleLine2: 'chỉ bán mẻ làm trong ngày',
  aboutLead1:
    'Bếp đỏ lửa từ 4 giờ sáng khi mẻ thịt nạc đùi heo và thịt bò tươi vừa rời lò mổ còn giữ nguyên độ dẻo kết dính. Từng đòn giò được bọc hai lớp lá chuối hột rửa sạch, hấp chín vừa tới để giữ vị ngọt hậu tự nhiên.',
  aboutLead2:
    'Với nem tôm đất và chả ram Bình Định, bếp bóc tôm sông tươi cuốn mới mỗi ngày, lót màng chống dính từng lớp để khách mua về chỉ cần thả chảo vài phút là có đĩa nem giòn rụm.',
  aboutBullets: [
    'Không hàn the · không phụ gia tạo giòn · không bột pha',
    'Nước mắm cốt cá cơm 40 độ đạm, tiêu hạt Tiên Phước, tỏi Lý Sơn',
    'Ghi rõ ngày giờ ra lò, cách rán giòn và hạn dùng trên mỗi hộp',
  ],
  aboutImageUrl: '/images/products/gio-lua-la-chuoi.jpg',
};
