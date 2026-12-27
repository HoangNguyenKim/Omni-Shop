export type TetMenuCategoryId = 'gio-cha' | 'nem-tuoi' | 'combo-qua-bieu';

export interface TetMenuCategory {
  id: TetMenuCategoryId;
  label: string;
}

export interface TetMenuVariant {
  id: string;
  label: string;
  note?: string;
  price: number;
  inStock: boolean;
}

export interface TetMenuItem {
  id: string;
  name: string;
  categoryId: TetMenuCategoryId;
  categoryLabel: string;
  imageUrl: string;
  tetBadge?: string;
  shortDesc: string;
  fullDesc: string;
  ingredients: string;
  servingNote: string;
  inStock: boolean;
  variants: TetMenuVariant[];
}

export const TET_MENU_CATEGORIES: TetMenuCategory[] = [
  { id: 'gio-cha', label: 'Giò Chả' },
  { id: 'nem-tuoi', label: 'Nem Tôm' },
  { id: 'combo-qua-bieu', label: 'Quà Biếu' },
];

export const TET_MENU_MOCK_ITEMS: TetMenuItem[] = [
  {
    id: 'gio-lua-lat-do',
    name: 'Giò Lụa Lá Chuối Buộc Lạt Đỏ',
    categoryId: 'gio-cha',
    categoryLabel: 'Giò Chả',
    imageUrl: '/images/products/gio-lua-la-chuoi.jpg',
    tetBadge: 'Món Tết',
    shortDesc:
      'Thịt nạc đùi mổ ấm lúc 4h sáng, giã cùng nước mắm cốt cá cơm, gói hai lớp lá chuối hột thơm lừng.',
    fullDesc:
      'Đòn giò lụa chuẩn vị Ước Lễ, mặt cắt mịn hồng tự nhiên, có lỗ khí nhẹ và độ giòn dai thanh ngọt. Không hàn the, không pha bột — đặc biệt buộc lạt đỏ trang trọng cho mâm cỗ cúng Tất niên và đầu xuân.',
    ingredients: 'Thịt nạc đùi lợn tươi, nước mắm cốt nhĩ, tiêu sọ Phú Quốc, lá chuối hột.',
    servingNote: 'Thái khoanh chấm muối tiêu chanh hoặc ăn kèm dưa hành muối ngày Tết.',
    inStock: true,
    variants: [
      { id: '500g', label: 'Đòn 500g', note: 'Gói lá chuối buộc lạt đỏ', price: 135000, inStock: true },
      { id: '1kg', label: 'Đòn 1kg (Giò lễ)', note: 'Khổ lớn bày mâm cỗ Tết', price: 260000, inStock: true },
    ],
  },
  {
    id: 'nem-tom-chua-ran',
    name: 'Nem Tôm Đất Chưa Rán',
    categoryId: 'nem-tuoi',
    categoryLabel: 'Nem Tôm & Nem Chua',
    imageUrl: '/images/products/nem-tom-chua-ran.jpg',
    tetBadge: 'Cuốn tươi',
    shortDesc:
      'Tôm đất bóc vỏ tươi nguyên con, nhân thịt vai, miến dong và mộc nhĩ cuốn sẵn — chỉ việc chiên vàng giòn.',
    fullDesc:
      'Mỗi chiếc nem được cuốn chắc tay trong ngày bằng bánh đa nem làng Chều phơi sương, xếp lớp tách dính gọn gàng trong hộp. Bảo quản ngăn mát dùng trong 2 ngày hoặc cấp đông đến 15 ngày vẫn giữ vỏ giòn rụm.',
    ingredients: 'Tôm đất tươi, thịt nạc vai băm, mộc nhĩ, nấm hương, miến dong, trứng gà ta.',
    servingNote: 'Chiên ngập dầu lửa vừa 6–8 phút hoặc nồi chiên không dầu 180°C trong 12 phút.',
    inStock: true,
    variants: [
      { id: '10-cuon', label: 'Hộp 10 cuốn', note: 'Vừa 1 đĩa gia đình 3–4 người', price: 130000, inStock: true },
      { id: '20-cuon', label: 'Hộp 20 cuốn', note: 'Tiện cho mâm cỗ tiếp khách', price: 250000, inStock: true },
    ],
  },
  {
    id: 'combo-qua-bieu-sum-vay',
    name: 'Hộp Quà Tết Sum Vầy (4 Món)',
    categoryId: 'combo-qua-bieu',
    categoryLabel: 'Combo Quà Biếu',
    imageUrl: '/images/products/hero-mam-gio-cha.jpg',
    tetBadge: 'Quà biếu',
    shortDesc:
      'Gồm 1 đòn Giò lụa 500g, 1 miếng Chả quế 500g, 1 hộp Nem tôm chưa rán và 1 chục Nem chua lá ổi.',
    fullDesc:
      'Bộ quà biếu thực tế, sang trọng dành tặng ông bà, bố mẹ hoặc đối tác. Các món được hút chân không sạch sẽ, kèm túi đá gel giữ lạnh và thiệp chúc Xuân Đinh Mùi trang nhã.',
    ingredients: 'Giò lụa lá chuối 500g · Chả quế 500g · Nem tôm 10 cuốn · Nem chua 10 chiếc.',
    servingNote: 'Có sẵn túi xách đỏ ép kim & thiệp chúc Tết miễn phí theo lời nhắn.',
    inStock: true,
    variants: [
      { id: 'tieu-chuan', label: 'Hộp Tiêu Chuẩn', note: '4 món đặc sản + túi giữ lạnh', price: 485000, inStock: true },
      { id: 'cao-cap', label: 'Hộp Quà Biếu Túi Đỏ', note: 'Thêm chả bò 500g + hộp cứng ép kim', price: 650000, inStock: true },
    ],
  },
  {
    id: 'cha-que-nuong-ong-tre',
    name: 'Chả Quế Nướng Ống Tre',
    categoryId: 'gio-cha',
    categoryLabel: 'Giò Chả',
    imageUrl: '/images/products/cha-que-nuong.jpg',
    tetBadge: 'Bán chạy',
    shortDesc:
      'Quết mật ong hoa nhãn và quế chi thơm nồng, nướng vàng ruộm trên than hoa giúp lớp vỏ bóng đẹp.',
    fullDesc:
      'Chả quế được nướng chậm trên ống tre bọc lá chuối, bề mặt vàng cánh gián thơm dịu vị quế Trà My, bên trong mềm mọng không khô xác. Món không thể thiếu cạnh đĩa xôi gấc ngày mùng Một.',
    ingredients: 'Thịt nạc thăn, mỡ gáy giòn, bột quế chi, nước mắm cốt, mật ong nguyên chất.',
    servingNote: 'Thái miếng hình thoi ăn nguội hoặc áp chảo 1 phút cho dậy mùi quế.',
    inStock: true,
    variants: [
      { id: '500g', label: 'Miếng 500g', note: 'Cắt sẵn theo yêu cầu', price: 155000, inStock: true },
      { id: '1kg', label: 'Miếng 1kg', note: 'Tiết kiệm cho gia đình đông người', price: 300000, inStock: true },
    ],
  },
  {
    id: 'cha-bo-da-nang',
    name: 'Chả Bò Tiêu Hạt Đặc Biệt',
    categoryId: 'gio-cha',
    categoryLabel: 'Giò Chả',
    imageUrl: '/images/products/cha-bo-da-nang.jpg',
    tetBadge: 'Đãi khách',
    shortDesc:
      'Làm từ 100% thịt bò đùi tươi lọc gân, điểm tiêu sọ nguyên hạt thơm cay nhẹ, cắt lát hồng hào.',
    fullDesc:
      'Đòn chả bò đậm vị, thơm nồng mùi tỏi phi và tiêu hạt nguyên vỏ. Món nhắm lý tưởng ngày Tết khi ăn kèm hành muối, tỏi Lý Sơn và tương ớt rim.',
    ingredients: 'Thịt bò đùi tươi 100%, tiêu sọ đen nguyên hạt, tỏi ta, nước mắm nhĩ.',
    servingNote: 'Ngăn mát giữ được 5 ngày; cắt khoanh mỏng bày đĩa lai rai đầu xuân.',
    inStock: true,
    variants: [
      { id: '500g', label: 'Đòn 500g', note: 'Gói lá chuối truyền thống', price: 180000, inStock: true },
      { id: '1kg', label: 'Đòn 1kg', note: 'Gồm 2 đòn 500g tiện chia biếu', price: 350000, inStock: true },
    ],
  },
  {
    id: 'cha-ram-tom-dat',
    name: 'Chả Ram Tôm Đất Bình Định',
    categoryId: 'nem-tuoi',
    categoryLabel: 'Nem Tôm & Nem Chua',
    imageUrl: '/images/products/cha-ram-tom-dat.jpg',
    tetBadge: 'Giòn rụm',
    shortDesc:
      'Cuốn nhỏ vừa miệng từ bánh tráng gạo phơi sương, nhân tôm đất và thịt ba chỉ băm béo bùi.',
    fullDesc:
      'Cuốn chả ram nhỏ gọn bằng ngón tay, chiên lên vàng ươm và giữ độ giòn lâu đến 30 phút. Rất được các bé và khách đến chúc Tết yêu thích.',
    ingredients: 'Tôm đất nguyên con, thịt ba chỉ, hành tím Lý Sơn, bánh tráng gạo mỏng.',
    servingNote: 'Không cần rã đông, thả trực tiếp vào dầu nóng già chiên 4–5 phút.',
    inStock: true,
    variants: [
      { id: '500g', label: 'Khay 500g (~35 cuốn)', note: 'Đóng hộp hút ẩm sạch sẽ', price: 145000, inStock: true },
      { id: '1kg', label: 'Khay 1kg (~70 cuốn)', note: 'Dùng cho tiệc họp mặt', price: 280000, inStock: true },
    ],
  },
  {
    id: 'nem-chua-la-oi',
    name: 'Nem Chua Lá Ổi Truyền Thống',
    categoryId: 'nem-tuoi',
    categoryLabel: 'Nem Tôm & Nem Chua',
    imageUrl: '/images/products/nem-chua-truyen-thong.jpg',
    tetBadge: 'Ủ lá ổi',
    shortDesc:
      'Lên men tự nhiên vừa độ chua thanh, giòn sần sật bì lợn sợi mảnh, kèm tỏi lát và ớt hiểm.',
    fullDesc:
      'Mỗi chiếc nem được gói gọn với lá ổi non và lá chuối tươi giúp dậy hương thơm đặc trưng. Bếp canh sẵn độ chín để đúng ngày khách nhận là ăn ngon nhất.',
    ingredients: 'Thịt nạc mông, bì lợn thái sợi, thính gạo rang, tỏi, ớt, lá ổi non.',
    servingNote: 'Bảo quản ngăn mát tủ lạnh ngay khi đạt độ chua vừa ý; chấm tương ớt.',
    inStock: true,
    variants: [
      { id: '10-chiec', label: 'Chục 10 chiếc', note: 'Chọn loại ít cay hoặc không ớt', price: 75000, inStock: true },
      { id: '20-chiec', label: 'Hộp 20 chiếc', note: 'Đóng hộp sạch tiện biếu tặng', price: 145000, inStock: true },
    ],
  },
  {
    id: 'gio-thu-xao-moc-nhi',
    name: 'Giò Thủ Xào Mộc Nhĩ Ép Khuôn',
    categoryId: 'gio-cha',
    categoryLabel: 'Giò Chả',
    imageUrl: '/images/products/gio-thu-xao.jpg',
    tetBadge: 'Mẻ chiều',
    shortDesc:
      'Tai, mũi, lưỡi lợn xào săn cùng mộc nhĩ, nấm hương và tiêu đập dập, ép khuôn chặt tay giòn sần sật.',
    fullDesc:
      'Món giò xào cổ truyền chỉ làm 1 mẻ ép khuôn mỗi chiều để giữ độ kết dính tự nhiên và vị béo vừa phải không ngấy.',
    ingredients: 'Tai lợn, thịt chân giò, mộc nhĩ đen, nấm hương rừng, tiêu sọ đập dập.',
    servingNote: 'Ăn kèm dưa món, củ kiệu muối chua ngọt rất đưa cơm ngày lạnh.',
    inStock: false,
    variants: [
      { id: '500g', label: 'Đòn 500g', note: 'Tạm hết mẻ hôm nay', price: 145000, inStock: false },
      { id: '1kg', label: 'Đòn 1kg', note: 'Tạm hết mẻ hôm nay', price: 280000, inStock: false },
    ],
  },
  {
    id: 'combo-mam-co-tat-nien',
    name: 'Combo Mâm Cỗ Tất Niên (6 Món)',
    categoryId: 'combo-qua-bieu',
    categoryLabel: 'Combo Quà Biếu',
    imageUrl: '/images/products/cha-com-lang-vong.jpg',
    tetBadge: 'Đặt trước Tết',
    shortDesc:
      'Trọn bộ giò lụa, chả quế, chả cốm, chả bò, nem tôm chưa rán và nem chua — đủ đầy cho 1 mâm cỗ 6–8 người.',
    fullDesc:
      'Tiết kiệm thời gian bếp núc ngày cuối năm: toàn bộ các món giò chả được hấp nóng trong sáng giao hàng, nem tôm cuốn mới sẵn hộp để gia đình chỉ việc bày mâm.',
    ingredients: 'Giò lụa 1kg · Chả quế 500g · Chả cốm 500g · Chả bò 500g · Nem tôm 20 cuốn · Nem chua 10 chiếc.',
    servingNote: 'Miễn phí túi giữ lạnh & giao đúng khung giờ cúng Tất niên (29–30 Tết).',
    inStock: true,
    variants: [
      { id: 'mam-6', label: 'Mâm 6–8 người', note: 'Đủ 6 món đặc sản chủ lực', price: 890000, inStock: true },
      { id: 'mam-10', label: 'Mâm 10–12 người', note: 'Tăng gấp đôi nem tôm & chả cốm', price: 1290000, inStock: true },
    ],
  },
];
