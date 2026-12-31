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

export interface FaqItemConfig {
  id: string;
  question: string;
  answer: string;
}

export interface TetWishConfig {
  tag: string;
  title: string;
  body: string;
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
  menuTitle: string;
  menuDescription: string;
  menuFooterNote: string;
  menuFooterHighlight: string;
  faqEnabled: boolean;
  faqEyebrow: string;
  faqTitle: string;
  faqDescription: string;
  faqItems: FaqItemConfig[];
  preOrderEnabled: boolean;
  preOrderBgImage: string;
  preOrderEyebrow: string;
  preOrderTitleLine1: string;
  preOrderTitleLine2: string;
  preOrderSubtitle: string;
  preOrderDescription: string;
  preOrderBullets: string[];
  preOrderSteps: string[];
  preOrderFormTitle: string;
  preOrderFormSubtitle: string;
  preOrderTypes: string[];
  preOrderSubmitLabel: string;
  orderMessageTemplate: string;
  preOrderMessageTemplate: string;
  visitEnabled: boolean;
  visitEyebrow: string;
  visitTitle: string;
  visitDeliveryNote: string;
  visitMapUrl: string;
  visitImageUrl: string;
  visitCardEyebrow: string;
  visitCtaLabel: string;
  tetThemeEnabled: boolean;
  tetTopBannerText: string;
  tetWishes: TetWishConfig[];
  // Cấu hình vận hành đặt hàng & giao hàng (CFG-01, CFG-02, CFG-03)
  shippingFee: number;
  paymentTimeoutMinutes: number;
  blockedDeliveryDates: string[];
}

export const DEFAULT_ORDER_MESSAGE_TEMPLATE = [
  'THÔNG TIN ĐẶT MÓN — {ten_quan}',
  '────────────────────────',
  'Chi tiết món đặt ({so_luong_mon} món):',
  '{danh_sach_mon}',
  '────────────────────────',
  'TỔNG TẠM TÍNH: {tong_tien}',
  '(Chưa gồm phí giao nội thành nếu có)',
  '────────────────────────',
  'Người nhận: {ten_khach}',
  'Số điện thoại: {so_dien_thoai}',
  'Địa chỉ nhận: {dia_chi}',
  'Ghi chú bếp: {ghi_chu}',
  '────────────────────────',
  'Nhờ bếp kiểm tra và xác nhận đơn giúp mình nhé.',
].join('\n');

export const DEFAULT_PREORDER_MESSAGE_TEMPLATE = [
  'YÊU CẦU ĐẶT TRƯỚC — {ten_quan}',
  '────────────────────────',
  'Khách hàng: {ten_khach}',
  'Số điện thoại: {so_dien_thoai}',
  'Loại yêu cầu: {loai_yeu_cau}',
  'Nội dung chi tiết: {noi_dung_yeu_cau}',
  '────────────────────────',
  'Nhờ bếp kiểm tra lịch mẻ và phản hồi giúp mình nhé.',
].join('\n');

export const STOREFRONT_SETTING_KEY = 'storefront';

export const DEFAULT_SITE_SETTINGS: SiteSettingsPayload = {
  brandName: 'Cửa Hàng Đặc Sản',
  brandSubtitle: '',
  logoUrl: '',
  district: 'A18TT18 Nguyễn Khuyến, Khu đô thị Văn Quán, Quận Hà Đông, Hà Nội',
  hours: '05:30 – 20:00 mỗi ngày (Mẻ giò mới lúc 05:30 & 14:30)',
  closedDays: 'Mở cửa tất cả các ngày trong tuần · Nghỉ mùng 1–3 Tết',
  hotline: '0962835015',
  zaloPhone: '0962835015',
  fbPageId: '61586199356576',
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
  menuTitle: 'Thực đơn',
  menuDescription:
    'Bấm vào từng nhóm để tra giá và quy cách đóng gói. Bấm vào tên món để xem hướng dẫn chiên/hấp chi tiết hoặc bấm + Giỏ để chọn nhanh.',
  menuFooterNote:
    '* Tất cả sản phẩm đều không hàn the, không bột pha. Có chia túi hút chân không 500g gửi đi xa hoặc mang lên máy bay.',
  menuFooterHighlight: 'Miễn phí túi đá gel giữ lạnh nội thành',
  faqEnabled: true,
  faqEyebrow: 'CẨM NANG & FAQ',
  faqTitle: 'Câu hỏi thường gặp',
  faqDescription:
    'Hướng dẫn chiên nem tôm giòn rụm, thời hạn bảo quản giò chả không hàn the và cách đặt giao nhanh. Điều chưa có ở đây xin cứ gọi bếp.',
  faqItems: [
    {
      id: 'faq-1',
      question:
        'Rán nem tôm đất & chả ram chưa rán thế nào để vỏ giòn lâu không ngấm mỡ?',
      answer:
        'Khi lấy từ ngăn đông ra chỉ cần để 8–10 phút cho tách rời từng cuốn (không rã đông nhão). Thả vào chảo dầu ấm vừa (160°C), rán lửa nhỏ đều 5–7 phút rồi nhích lửa lớn 20 giây cuối để ép dầu thừa ra ngoài. Nếu dùng nồi chiên không dầu: phết lớp dầu mỏng, quay 175°C trong 8 phút rồi lật mặt thêm 4 phút.',
    },
    {
      id: 'faq-2',
      question:
        'Giò lụa lá chuối & chả bò không hàn the bảo quản tủ lạnh được bao lâu?',
      answer:
        'Ở ngăn mát (2–4°C), giữ nguyên lớp lá chuối bọc quanh phần chưa cắt sẽ dùng ngon trong 5–7 ngày; trước bữa ăn có thể hấp cách thủy 5 phút cho giò mềm thơm như mới. Ở ngăn đông (-18°C), hút chân không giữ trọn vị trong 30 ngày.',
    },
    {
      id: 'faq-3',
      question:
        'Quy trình chốt đơn qua Zalo / Facebook trên web hoạt động thế nào?',
      answer:
        'Khi bạn chọn món trong giỏ, điền thông tin nhận hàng và bấm đặt qua Zalo hoặc Facebook, hệ thống sẽ tự động tổng hợp và sao chép sẵn toàn bộ danh sách món, số lượng, tổng tiền và địa chỉ vào bộ nhớ tạm rồi mở khung chat của bếp — bạn chỉ cần nhấn Dán (Paste) và Gửi.',
    },
    {
      id: 'faq-4',
      question:
        'Đặt mâm cỗ cúng hoặc quà biếu số lượng lớn cần báo trước bao lâu?',
      answer:
        'Với đơn lẻ ăn gia đình 1–3kg, bếp luôn có sẵn trong 4 mẻ mỗi ngày. Với đơn mâm cỗ từ 5kg hoặc đòn giò lễ 1kg buộc lạt đỏ biếu Tết/cơ quan, bạn nên nhắn trước 1 ngày để bếp chuẩn bị mẻ thịt sáng sớm riêng.',
    },
    {
      id: 'faq-5',
      question:
        'Giao hàng nội thành các món nem chưa rán có sợ bị chảy nước không?',
      answer:
        'Mọi đơn có nem tôm chưa rán, chả ram hoặc chả cốm đều được bếp đóng trong hộp cứng lót màng chống dính kèm túi giữ nhiệt và đá gel sạch, giao hỏa tốc nội thành trong 1–2 giờ nên luôn khô ráo mát lạnh.',
    },
    {
      id: 'faq-6',
      question:
        'Nhà có trẻ nhỏ muốn đặt giò chả ít tiêu cay có được không?',
      answer:
        'Giò lụa lá chuối, chả cốm làng Vòng và chả quế của bếp vị thanh dịu rất hợp cho bé. Riêng chả bò Đà Nẵng có tiêu hạt đậm vị — nếu cần mẻ ít tiêu riêng, bạn ghi chú vào ô Ghi chú bếp khi đặt trước 1 buổi nhé.',
    },
  ],
  preOrderEnabled: true,
  preOrderBgImage: '/images/products/cha-bo-da-nang.jpg',
  preOrderEyebrow: 'ORDER',
  preOrderTitleLine1: 'Đặt mâm cỗ · đơn số lượng',
  preOrderTitleLine2: '& quà biếu',
  preOrderSubtitle:
    'Để lại ngày giờ cần nhận và số lượng dự kiến, bếp sẽ liên hệ xác nhận ngay trong khung giờ mở cửa.',
  preOrderDescription:
    'Nhận chuẩn bị đòn giò lễ 1kg buộc lạt đỏ, khay nem tôm đất chưa rán cho tiệc gia đình, hộp quà hút chân không đi máy bay hoặc đơn bếp ăn cơ quan. Mỗi ngày bếp chỉ quết số lượng giới hạn theo thịt nóng sáng sớm.',
  preOrderBullets: [
    'Đòn giò lễ 1kg & giò thủ ép khuôn đặt trước 1 ngày',
    'Chia sẵn túi hút chân không 250g / 500g kèm nhãn hạn dùng',
    'Đơn tập thể từ 1.000.000₫ hỗ trợ phí giao tận nơi',
    'Tặng kèm tương ớt Bắc nhà làm & đá gel giữ lạnh',
  ],
  preOrderSteps: [
    '1. Điền yêu cầu đặt trước',
    '2. Tự sao chép & chuyển Zalo',
    '3. Bếp gọi chốt giờ giao nóng',
  ],
  preOrderFormTitle: 'Yêu cầu đặt cỗ · số lượng',
  preOrderFormSubtitle:
    'Nếu đặt lẻ ăn ngay trong ngày, bạn có thể chọn món trực tiếp ở bảng Thực đơn phía trên.',
  preOrderTypes: [
    'Đặt mâm cỗ cúng / giỗ chạp gia đình',
    'Đặt hộp quà biếu hút chân không (gửi đi xa)',
    'Đặt số lượng lớn cho công ty / tiệc liên hoan',
    'Đặt riêng mẻ giò chả ít tiêu cho trẻ nhỏ',
  ],
  preOrderSubmitLabel: 'Gửi yêu cầu đặt bếp qua Zalo',
  orderMessageTemplate: DEFAULT_ORDER_MESSAGE_TEMPLATE,
  preOrderMessageTemplate: DEFAULT_PREORDER_MESSAGE_TEMPLATE,
  visitEnabled: true,
  visitEyebrow: 'VISIT',
  visitTitle: 'Đường đến · giờ mở bếp',
  visitDeliveryNote:
    'Ghé lấy trực tiếp tại quầy hoặc giao hỏa tốc giữ lạnh 1–2 giờ',
  visitMapUrl: '',
  visitImageUrl: '/images/products/cha-ram-tom-dat.jpg',
  visitCardEyebrow: 'QUẦY BẾP & GIAO NHANH',
  visitCtaLabel: 'Chọn món giao ngay',
  tetThemeEnabled: true,
  tetTopBannerText:
    'Nhận đặt Giò lễ 1kg buộc lạt đỏ, Bánh chưng & Mâm cỗ Tết — Giao nóng tận nhà',
  tetWishes: [
    {
      tag: 'Lộc Đầu Xuân',
      title: 'An Khang Thịnh Vượng — Xuân Đinh Mùi 2027',
      body: 'Chúc gia đình năm mới sức khỏe dồi dào, mâm cơm đoàn viên luôn đủ đầy giò chả thơm ngon tròn vị!',
    },
    {
      tag: 'Phúc Trọn Vẹn',
      title: 'Vạn Sự Như Ý — Tài Lộc Đầy Nhà',
      body: 'Kính chúc quý khách một năm Đinh Mùi hanh thông, bình an và ấm áp bên người thân yêu.',
    },
    {
      tag: 'Quà Biếu Tết',
      title: 'Tấn Tài Tấn Lộc — Bếp Ấm Quanh Năm',
      body: 'Mừng xuân 2027, bếp nhận đặt trước giò lễ 1kg buộc lạt đỏ & khay nem tôm cúng tất niên, giao nóng đúng hẹn!',
    },
  ],
  shippingFee: 45000,
  paymentTimeoutMinutes: 15,
  blockedDeliveryDates: [],
};
