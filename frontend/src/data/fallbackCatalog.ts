import { BRAND_CONFIG } from '../config/brand';
import type { Category, Product, SiteSettings } from '../types/shop';
import {
  DEFAULT_ORDER_MESSAGE_TEMPLATE,
  DEFAULT_PREORDER_MESSAGE_TEMPLATE,
} from '../utils/format';

export const RIBBON_LABELS: Record<string, string> = {
  'gio-lua-la-chuoi': 'Bán chạy',
  'cha-bo-da-nang': 'Đặc trưng',
  'nem-tom-dat-chua-ran': 'Hết sớm sáng',
  'cha-ram-tom-dat': 'Cuốn tươi',
  'nem-chua-truyen-thong': 'Ủ lá ổi',
  'cha-que-nuong-ong-tre': 'Nướng than',
  'gio-thu-xao': 'Đãi khách',
  'cha-com-lang-vong': 'Cho bé',
};

export const FALLBACK_CATEGORIES: Category[] = [
  { id: 1, name: 'Giò Chả Gia Truyền', slug: 'gio-cha-gia-truyen', displayOrder: 1 },
  { id: 2, name: 'Nem Tôm & Nem Chưa Rán', slug: 'nem-tom-nem-chua-ran', displayOrder: 2 },
  { id: 3, name: 'Món Chế Biến Sẵn & Nem Chua', slug: 'mon-che-bien-san', displayOrder: 3 },
];

export const FALLBACK_PRODUCTS: Product[] = [
  {
    id: 1,
    categoryId: 1,
    name: 'Giò lụa lá chuối Ước Lễ',
    slug: 'gio-lua-la-chuoi',
    description:
      'Giã từ thịt nạc đùi heo mổ ấm lúc 4 giờ sáng cùng nước mắm cốt cá cơm Phú Quốc 40 độ đạm. Gói hai lớp lá chuối hột tươi, luộc chín vừa tới nên khoanh giò trắng hồng nhẹ, giòn dai tự nhiên với các lỗ rỗ khí nhỏ, thơm dịu mùi lá chuối chín.',
    ingredients:
      'Thịt nạc đùi heo nóng 92%, mỡ khổ giòn 5%, nước mắm cốt cá cơm nguyên chất, tiêu trắng xay mịn. Không hàn the, không bột pha.',
    cookingGuide:
      'Ăn ngay sau khi cắt khoanh dày 1,2 cm. Nếu để ngăn mát tủ lạnh, có thể hấp cách thủy lại 5 phút trên xửng cho giò mềm thơm mùi lá chuối như mới ra lò.',
    dippingNote:
      'Chấm nước mắm cốt dầm ớt hiểm xanh hoặc rắc thêm chút tiêu sọ xay.',
    storageNote:
      'Ngăn mát (2–4°C) dùng ngon trong 5–7 ngày; ngăn đông giữ nguyên hương vị trong 30 ngày.',
    badgeText: 'Bán chạy',
    weightOrUnit: 'Đòn 500g',
    price: 135000,
    imageUrl: '/images/products/gio-lua-la-chuoi.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    id: 2,
    categoryId: 1,
    name: 'Chả bò Đà Nẵng tiêu hạt',
    slug: 'cha-bo-da-nang',
    description:
      'Làm từ thịt bò đùi tươi lọc sạch gân, quết dẻo cùng tỏi Lý Sơn, đường phèn và hạt tiêu đen Tiên Phước đập dập. Lát cắt hồng đỏ tự nhiên, vị ngọt đậm của thịt bò hòa cùng vị cay nồng ấm của tiêu hạt rang.',
    ingredients:
      'Thịt đùi bò tươi 100%, tiêu đen nguyên hạt Tiên Phước, tỏi ta Lý Sơn, nước mắm nhĩ, lá chuối tươi gói tay.',
    cookingGuide:
      'Cắt lát chéo hoặc múi cau bày đĩa ăn nguội trực tiếp, kẹp bánh mì nóng giòn hoặc làm mồi nhắm cùng tỏi tươi.',
    dippingNote: 'Chấm muối tiêu chanh hoặc tương ớt xào miền Trung.',
    storageNote:
      'Ngăn mát tủ lạnh 7 ngày khi chưa mở hết lá; bọc kín màng thực phẩm sau khi cắt.',
    badgeText: 'Đặc trưng',
    weightOrUnit: 'Đòn 500g',
    price: 175000,
    imageUrl: '/images/products/cha-bo-da-nang.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    id: 3,
    categoryId: 1,
    name: 'Chả quế nướng ống tre',
    slug: 'cha-que-nuong-ong-tre',
    description:
      'Mọc heo tươi phối cùng bột quế vỏ Trà My nguyên chất và chút mật ong rừng, phết đều từng lớp mỏng rồi nướng chậm trên lửa than hoa. Lớp vỏ vàng nâu óng ả dậy hương quế ấm, bên trong mềm mọng không khô bã.',
    ingredients:
      'Nạc vai heo tươi, mỡ gáy giòn, bột quế Trà My tuyển chọn, mật ong hoa nhãn, nước mắm cốt.',
    cookingGuide:
      'Dùng ngay với xôi trắng, bánh cuốn nóng hoặc làm nóng nhanh bằng nồi chiên không dầu ở 160°C trong 3–4 phút.',
    dippingNote:
      'Hợp nhất khi ăn kèm nước chấm bánh cuốn pha ấm hoặc nước mắm tỏi ớt dịu.',
    storageNote:
      'Ngăn mát 5 ngày; cấp đông hút chân không tối đa 30 ngày.',
    badgeText: 'Nướng than',
    weightOrUnit: 'Miếng 500g',
    price: 145000,
    imageUrl: '/images/products/cha-que-nuong.jpg',
    isAvailable: true,
    isFeatured: false,
  },
  {
    id: 4,
    categoryId: 2,
    name: 'Nem tôm đất chưa rán (Cuốn sẵn)',
    slug: 'nem-tom-dat-chua-ran',
    description:
      'Mỗi cuốn nem gói trọn một con tôm đất sông tươi bóc vỏ chừa đuôi, quyện cùng thịt vai băm, mộc nhĩ, miến dong và củ đậu thái hạt lựu trong lớp bánh tráng mỏng dẻo. Bếp cuốn mới trong ngày để khách mua về chỉ việc thả chảo rán nóng giòn.',
    ingredients:
      'Tôm đất tươi nguyên con, thịt nạc vai heo, mộc nhĩ rừng, nấm hương, củ đậu, cà rốt, hành lá, bánh tráng gạo mỏng.',
    cookingGuide:
      'Làm nóng dầu ở lửa vừa (160°C), thả nem vào chiên vàng đều 6–7 phút hoặc nồi chiên không dầu 180°C (phết lớp dầu mỏng) trong 12 phút.',
    dippingNote:
      'Pha nước mắm chua ngọt tỏi ớt kèm đu đủ xanh ngâm giấm và rau sống tươi.',
    storageNote:
      'Ngăn mát 2 ngày; ngăn đông có hộp lót màng chống dính giữ trọn độ giòn tới 30 ngày.',
    badgeText: 'Hết sớm sáng',
    weightOrUnit: 'Hộp 10 cuốn lớn',
    price: 125000,
    imageUrl: '/images/products/nem-tom-chua-ran.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    id: 5,
    categoryId: 2,
    name: 'Chả ram tôm đất Bình Định (Sơ chế)',
    slug: 'cha-ram-tom-dat',
    description:
      'Cuốn nhỏ cỡ ngón tay bằng bánh tráng phơi sương Bình Định chính gốc nên khi chiên lên giòn xốp rụm suốt nhiều giờ mà không ngấm dầu. Nhân tôm đất đỏ ngọt tự nhiên quyện chút thịt ba chỉ béo mềm và hành tím phi thơm.',
    ingredients:
      'Tôm đất đầm Thị Nại, thịt ba chỉ heo tươi, hành tím Lý Sơn thái lát, bánh tráng phơi sương Bình Định, tiêu sọ.',
    cookingGuide:
      'Lấy trực tiếp từ ngăn đông thả vào chảo dầu nguội vừa ấm, bật lửa nhỏ vừa đảo đều 5–6 phút tới khi vỏ vàng rơm.',
    dippingNote:
      'Cuốn lá cải bẹ xanh, dưa leo, xoài chua chấm tương ớt cay hoặc mắm đậu phộng.',
    storageNote:
      'Bảo quản ngăn đông (-18°C) dùng dần trong 45 ngày; không để ngăn mát lâu tránh ẩm bánh tráng.',
    badgeText: 'Cuốn tươi',
    weightOrUnit: 'Khay 500g (~32 cuốn)',
    price: 155000,
    imageUrl: '/images/products/cha-ram-tom-dat.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    id: 6,
    categoryId: 3,
    name: 'Nem chua truyền thống gói lá ổi',
    slug: 'nem-chua-truyen-thong',
    description:
      'Thịt mông heo nạc dẻo trộn bì heo thái sợi mảnh trong veo, thính gạo tám rang vàng cùng lá ổi non, lát tỏi trắng và ớt hiểm đỏ. Ủ tự nhiên đủ 36–48 giờ cho vị chua thanh dịu, cắn giòn sần sật, khô ráo sạch sẽ.',
    ingredients:
      'Thịt nạc mông heo tươi, bì heo luộc cạo sạch mỡ thái chỉ, thính gạo tám thơm, lá ổi non, tỏi ta, ớt tươi, lá chuối ngự.',
    cookingGuide:
      'Bóc lá dùng ngay khi nem đã đạt độ chua vừa ý; hoặc đem nướng nhẹ trên than hồng làm món nem chua nướng.',
    dippingNote:
      'Chấm tương ớt Bắc cay nồng (bếp tặng kèm 1 gói tương ớt nhà làm cho mỗi chục).',
    storageNote:
      'Khi nem đã đủ độ chua, cất ngay vào ngăn mát tủ lạnh để hãm chua, dùng ngon trong 7–10 ngày.',
    badgeText: 'Ủ lá ổi',
    weightOrUnit: 'Chục 10 chiếc',
    price: 95000,
    imageUrl: '/images/products/nem-chua-truyen-thong.jpg',
    isAvailable: true,
    isFeatured: true,
  },
  {
    id: 7,
    categoryId: 3,
    name: 'Giò thủ xào mộc nhĩ tiêu sọ',
    slug: 'gio-thu-xao',
    description:
      'Tai heo, mũi heo và lưỡi heo sơ chế kỹ với gừng rượu, thái bản vừa ăn rồi xào săn tay trên chảo gang cùng mộc nhĩ rừng và nấm hương Bắc Kạn. Ép khuôn inox truyền thống chặt tay khi còn nóng nên khoanh giò kết dính tự nhiên, giòn sần sật.',
    ingredients:
      'Tai heo giòn, lưỡi heo, thịt má đào, mộc nhĩ đen, nấm hương rừng, nước mắm cốt, tiêu sọ nguyên hạt đập dập.',
    cookingGuide:
      'Thái khoanh mỏng 0,8 cm bày đĩa ăn ngay cùng cơm nóng, bánh chưng hoặc cuốn bánh tráng rau sống.',
    dippingNote:
      'Ăn kèm dưa hành muối chua ngọt và chấm nước mắm nguyên chất cắt ớt.',
    storageNote:
      'Luôn giữ ở ngăn mát tủ lạnh (2–5°C) để khoanh giò săn giòn, dùng trong 10 ngày.',
    badgeText: 'Đãi khách',
    weightOrUnit: 'Đòn 500g',
    price: 140000,
    imageUrl: '/images/products/gio-thu-xao.jpg',
    isAvailable: true,
    isFeatured: false,
  },
  {
    id: 8,
    categoryId: 3,
    name: 'Chả cốm làng Vòng hấp sơ',
    slug: 'cha-com-lang-vong',
    description:
      'Giò sống quết dẻo trộn đều cùng hạt cốm mộc non dẻo thơm lừng, nặn miếng tròn vừa ăn rồi hấp chín sơ trên lá sen và chiên vàng nhẹ. Khi chiên nóng lại ở nhà, lớp vỏ giòn nhẹ trong khi hạt cốm bên trong vẫn mềm dẻo ngọt bùi.',
    ingredients:
      'Thịt nạc vai heo xay dẻo, cốm non làng Vòng (22%), mỡ phần hạt lựu nhỏ, nước mắm nhĩ, lá sen khô ủ hương.',
    cookingGuide:
      'Chiên áp chảo ít dầu ở lửa vừa 2 phút mỗi mặt hoặc quay nồi chiên không dầu 175°C trong 6 phút.',
    dippingNote:
      'Ăn kèm bún đậu mắm tôm đánh sủi bọt chanh ớt, hoặc chấm tương ớt cho trẻ nhỏ.',
    storageNote:
      'Ngăn mát 5 ngày; ngăn đông hút chân không giữ trọn mùi cốm mới trong 30 ngày.',
    badgeText: 'Cho bé',
    weightOrUnit: 'Túi hút chân không 500g',
    price: 130000,
    imageUrl: '/images/products/cha-com-lang-vong.jpg',
    isAvailable: true,
    isFeatured: false,
  },
];

export const FALLBACK_SITE_SETTINGS: SiteSettings = {
  brandName: BRAND_CONFIG.name,
  brandSubtitle: BRAND_CONFIG.subtitle,
  logoUrl: '/uploads/5bb08446-79ed-4c20-8468-0baede0155c3.png',
  district: BRAND_CONFIG.district,
  hours: BRAND_CONFIG.hours,
  closedDays: 'Mở cửa tất cả các ngày trong tuần · Nghỉ mùng 1–3 Tết',
  hotline: BRAND_CONFIG.hotline,
  zaloPhone: BRAND_CONFIG.zaloPhone,
  fbPageId: BRAND_CONFIG.fbPageId,
  sealText: 'LÀM TƯƠI MỖI SÁNG · GÓI LÁ CHUỐI ·',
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
};

export function normalizeSiteSettings(
  raw?: Partial<SiteSettings> | null,
): SiteSettings {
  if (!raw || typeof raw !== 'object') {
    return {
      ...FALLBACK_SITE_SETTINGS,
      heroSlides: FALLBACK_SITE_SETTINGS.heroSlides.map((s) => ({ ...s })),
      stats: FALLBACK_SITE_SETTINGS.stats.map((s) => ({ ...s })),
      aboutBullets: [...FALLBACK_SITE_SETTINGS.aboutBullets],
      faqItems: FALLBACK_SITE_SETTINGS.faqItems.map((item) => ({ ...item })),
      preOrderBullets: [...FALLBACK_SITE_SETTINGS.preOrderBullets],
      preOrderSteps: [...FALLBACK_SITE_SETTINGS.preOrderSteps],
      preOrderTypes: [...FALLBACK_SITE_SETTINGS.preOrderTypes],
      tetWishes: FALLBACK_SITE_SETTINGS.tetWishes.map((w) => ({ ...w })),
    };
  }

  const heroSlides =
    Array.isArray(raw.heroSlides) && raw.heroSlides.length > 0
      ? raw.heroSlides.map((slide, idx) => ({
          id: slide.id || `slide-${idx + 1}`,
          eyebrow: slide.eyebrow ?? '',
          titleLine1: slide.titleLine1 ?? '',
          titleLine2: slide.titleLine2 ?? '',
          lead: slide.lead ?? '',
          image: slide.image || '/images/products/hero-mam-gio-cha.jpg',
          imageAlt: slide.imageAlt || slide.titleLine1 || 'Ảnh đặc sản tại bếp',
        }))
      : FALLBACK_SITE_SETTINGS.heroSlides.map((s) => ({ ...s }));

  const stats =
    Array.isArray(raw.stats) && raw.stats.length > 0
      ? raw.stats.map((st, idx) => {
          const fallbackStat =
            FALLBACK_SITE_SETTINGS.stats[idx] ?? FALLBACK_SITE_SETTINGS.stats[0];
          return {
            target:
              typeof st.target === 'number' && Number.isFinite(st.target)
                ? st.target
                : fallbackStat.target,
            suffix: typeof st.suffix === 'string' ? st.suffix : fallbackStat.suffix,
            caption:
              typeof st.caption === 'string' ? st.caption : fallbackStat.caption,
          };
        })
      : FALLBACK_SITE_SETTINGS.stats.map((s) => ({ ...s }));

  const aboutBullets = Array.isArray(raw.aboutBullets)
    ? raw.aboutBullets.filter((item): item is string => typeof item === 'string')
    : [...FALLBACK_SITE_SETTINGS.aboutBullets];

  return {
    brandName:
      typeof raw.brandName === 'string' && raw.brandName.trim()
        ? raw.brandName
        : FALLBACK_SITE_SETTINGS.brandName,
    brandSubtitle:
      typeof raw.brandSubtitle === 'string'
        ? raw.brandSubtitle
        : FALLBACK_SITE_SETTINGS.brandSubtitle,
    logoUrl: typeof raw.logoUrl === 'string' ? raw.logoUrl : '',
    district:
      typeof raw.district === 'string' && raw.district.trim()
        ? raw.district
        : FALLBACK_SITE_SETTINGS.district,
    hours:
      typeof raw.hours === 'string' && raw.hours.trim()
        ? raw.hours
        : FALLBACK_SITE_SETTINGS.hours,
    closedDays:
      typeof raw.closedDays === 'string' && raw.closedDays.trim()
        ? raw.closedDays
        : FALLBACK_SITE_SETTINGS.closedDays,
    hotline:
      typeof raw.hotline === 'string' && raw.hotline.trim()
        ? raw.hotline
        : FALLBACK_SITE_SETTINGS.hotline,
    zaloPhone:
      typeof raw.zaloPhone === 'string' && raw.zaloPhone.trim()
        ? raw.zaloPhone
        : FALLBACK_SITE_SETTINGS.zaloPhone,
    fbPageId:
      typeof raw.fbPageId === 'string' && raw.fbPageId.trim()
        ? raw.fbPageId
        : FALLBACK_SITE_SETTINGS.fbPageId,
    sealText:
      typeof raw.sealText === 'string'
        ? raw.sealText
        : FALLBACK_SITE_SETTINGS.sealText,
    heroSlides,
    stats,
    aboutTitleLine1:
      typeof raw.aboutTitleLine1 === 'string' && raw.aboutTitleLine1.trim()
        ? raw.aboutTitleLine1
        : FALLBACK_SITE_SETTINGS.aboutTitleLine1,
    aboutTitleLine2:
      typeof raw.aboutTitleLine2 === 'string'
        ? raw.aboutTitleLine2
        : FALLBACK_SITE_SETTINGS.aboutTitleLine2,
    aboutLead1:
      typeof raw.aboutLead1 === 'string'
        ? raw.aboutLead1
        : FALLBACK_SITE_SETTINGS.aboutLead1,
    aboutLead2:
      typeof raw.aboutLead2 === 'string'
        ? raw.aboutLead2
        : FALLBACK_SITE_SETTINGS.aboutLead2,
    aboutBullets,
    aboutImageUrl:
      typeof raw.aboutImageUrl === 'string' && raw.aboutImageUrl.trim()
        ? raw.aboutImageUrl
        : FALLBACK_SITE_SETTINGS.aboutImageUrl,
    menuTitle:
      typeof raw.menuTitle === 'string'
        ? raw.menuTitle
        : FALLBACK_SITE_SETTINGS.menuTitle,
    menuDescription:
      typeof raw.menuDescription === 'string'
        ? raw.menuDescription
        : FALLBACK_SITE_SETTINGS.menuDescription,
    menuFooterNote:
      typeof raw.menuFooterNote === 'string'
        ? raw.menuFooterNote
        : FALLBACK_SITE_SETTINGS.menuFooterNote,
    menuFooterHighlight:
      typeof raw.menuFooterHighlight === 'string'
        ? raw.menuFooterHighlight
        : FALLBACK_SITE_SETTINGS.menuFooterHighlight,
    faqEnabled:
      typeof raw.faqEnabled === 'boolean'
        ? raw.faqEnabled
        : FALLBACK_SITE_SETTINGS.faqEnabled,
    faqEyebrow:
      typeof raw.faqEyebrow === 'string'
        ? raw.faqEyebrow
        : FALLBACK_SITE_SETTINGS.faqEyebrow,
    faqTitle:
      typeof raw.faqTitle === 'string'
        ? raw.faqTitle
        : FALLBACK_SITE_SETTINGS.faqTitle,
    faqDescription:
      typeof raw.faqDescription === 'string'
        ? raw.faqDescription
        : FALLBACK_SITE_SETTINGS.faqDescription,
    faqItems: Array.isArray(raw.faqItems)
      ? raw.faqItems
          .filter(
            (item): item is { id: string; question: string; answer: string } =>
              Boolean(item) &&
              typeof item.question === 'string' &&
              typeof item.answer === 'string',
          )
          .map((item, idx) => ({
            id: item.id || `faq-${idx + 1}`,
            question: item.question,
            answer: item.answer,
          }))
      : FALLBACK_SITE_SETTINGS.faqItems.map((item) => ({ ...item })),
    preOrderEnabled:
      typeof raw.preOrderEnabled === 'boolean'
        ? raw.preOrderEnabled
        : FALLBACK_SITE_SETTINGS.preOrderEnabled,
    preOrderBgImage:
      typeof raw.preOrderBgImage === 'string'
        ? raw.preOrderBgImage
        : FALLBACK_SITE_SETTINGS.preOrderBgImage,
    preOrderEyebrow:
      typeof raw.preOrderEyebrow === 'string'
        ? raw.preOrderEyebrow
        : FALLBACK_SITE_SETTINGS.preOrderEyebrow,
    preOrderTitleLine1:
      typeof raw.preOrderTitleLine1 === 'string'
        ? raw.preOrderTitleLine1
        : FALLBACK_SITE_SETTINGS.preOrderTitleLine1,
    preOrderTitleLine2:
      typeof raw.preOrderTitleLine2 === 'string'
        ? raw.preOrderTitleLine2
        : FALLBACK_SITE_SETTINGS.preOrderTitleLine2,
    preOrderSubtitle:
      typeof raw.preOrderSubtitle === 'string'
        ? raw.preOrderSubtitle
        : FALLBACK_SITE_SETTINGS.preOrderSubtitle,
    preOrderDescription:
      typeof raw.preOrderDescription === 'string'
        ? raw.preOrderDescription
        : FALLBACK_SITE_SETTINGS.preOrderDescription,
    preOrderBullets: Array.isArray(raw.preOrderBullets)
      ? raw.preOrderBullets.filter((b): b is string => typeof b === 'string')
      : [...FALLBACK_SITE_SETTINGS.preOrderBullets],
    preOrderSteps: Array.isArray(raw.preOrderSteps)
      ? raw.preOrderSteps.filter((s): s is string => typeof s === 'string')
      : [...FALLBACK_SITE_SETTINGS.preOrderSteps],
    preOrderFormTitle:
      typeof raw.preOrderFormTitle === 'string'
        ? raw.preOrderFormTitle
        : FALLBACK_SITE_SETTINGS.preOrderFormTitle,
    preOrderFormSubtitle:
      typeof raw.preOrderFormSubtitle === 'string'
        ? raw.preOrderFormSubtitle
        : FALLBACK_SITE_SETTINGS.preOrderFormSubtitle,
    preOrderTypes: Array.isArray(raw.preOrderTypes)
      ? raw.preOrderTypes.filter((t): t is string => typeof t === 'string')
      : [...FALLBACK_SITE_SETTINGS.preOrderTypes],
    preOrderSubmitLabel:
      typeof raw.preOrderSubmitLabel === 'string'
        ? raw.preOrderSubmitLabel
        : FALLBACK_SITE_SETTINGS.preOrderSubmitLabel,
    orderMessageTemplate:
      typeof raw.orderMessageTemplate === 'string'
        ? raw.orderMessageTemplate
        : FALLBACK_SITE_SETTINGS.orderMessageTemplate,
    preOrderMessageTemplate:
      typeof raw.preOrderMessageTemplate === 'string'
        ? raw.preOrderMessageTemplate
        : FALLBACK_SITE_SETTINGS.preOrderMessageTemplate,
    visitEnabled:
      typeof raw.visitEnabled === 'boolean'
        ? raw.visitEnabled
        : FALLBACK_SITE_SETTINGS.visitEnabled,
    visitEyebrow:
      typeof raw.visitEyebrow === 'string'
        ? raw.visitEyebrow
        : FALLBACK_SITE_SETTINGS.visitEyebrow,
    visitTitle:
      typeof raw.visitTitle === 'string'
        ? raw.visitTitle
        : FALLBACK_SITE_SETTINGS.visitTitle,
    visitDeliveryNote:
      typeof raw.visitDeliveryNote === 'string'
        ? raw.visitDeliveryNote
        : FALLBACK_SITE_SETTINGS.visitDeliveryNote,
    visitMapUrl:
      typeof raw.visitMapUrl === 'string'
        ? raw.visitMapUrl
        : FALLBACK_SITE_SETTINGS.visitMapUrl,
    visitImageUrl:
      typeof raw.visitImageUrl === 'string'
        ? raw.visitImageUrl
        : FALLBACK_SITE_SETTINGS.visitImageUrl,
    visitCardEyebrow:
      typeof raw.visitCardEyebrow === 'string'
        ? raw.visitCardEyebrow
        : FALLBACK_SITE_SETTINGS.visitCardEyebrow,
    visitCtaLabel:
      typeof raw.visitCtaLabel === 'string'
        ? raw.visitCtaLabel
        : FALLBACK_SITE_SETTINGS.visitCtaLabel,
    tetThemeEnabled:
      typeof raw.tetThemeEnabled === 'boolean'
        ? raw.tetThemeEnabled
        : FALLBACK_SITE_SETTINGS.tetThemeEnabled,
    tetTopBannerText:
      typeof raw.tetTopBannerText === 'string'
        ? raw.tetTopBannerText
        : FALLBACK_SITE_SETTINGS.tetTopBannerText,
    tetWishes:
      Array.isArray(raw.tetWishes) && raw.tetWishes.length > 0
        ? raw.tetWishes.map((w, idx) => ({
            tag: typeof w?.tag === 'string' ? w.tag : `Lộc ${idx + 1}`,
            title: typeof w?.title === 'string' ? w.title : '',
            body: typeof w?.body === 'string' ? w.body : '',
          }))
        : FALLBACK_SITE_SETTINGS.tetWishes.map((w) => ({ ...w })),
  };
}
