import { Check, ExternalLink, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useState } from 'react';
import {
  getDynamicContactUrl,
  useSiteSettings,
} from '../context/SiteSettingsContext';

const ORDER_TYPES = [
  'Đặt mâm cỗ cúng / giỗ chạp gia đình',
  'Đặt hộp quà biếu hút chân không (gửi đi xa)',
  'Đặt số lượng lớn cho công ty / tiệc liên hoan',
  'Đặt riêng mẻ giò chả ít tiêu cho trẻ nhỏ',
];

export function PreOrderAndVisitFooter() {
  const { settings } = useSiteSettings();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [orderType, setOrderType] = useState(ORDER_TYPES[0]);
  const [content, setContent] = useState('');
  const [agreed, setAgreed] = useState(true);
  const [copiedBulk, setCopiedBulk] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const zaloUrl = getDynamicContactUrl('ZALO', settings);
  const facebookUrl = getDynamicContactUrl('FACEBOOK', settings);

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanBulkPhone = phone.trim().replace(/[\s.-]+/g, '');
    if (!fullName.trim() || !cleanBulkPhone) {
      setFormError('Vui lòng điền Họ tên và Số điện thoại để bếp gọi xác nhận.');
      return;
    }
    if (!/^(0|\+84)[0-9]{8,10}$/.test(cleanBulkPhone)) {
      setFormError('Vui lòng nhập số điện thoại 10 số hợp lệ (VD: 0912345678).');
      return;
    }

    const message = [
      `YÊU CẦU ĐẶT TRƯỚC — ${settings.brandName.toUpperCase()}`,
      `────────────────────────`,
      `Khách hàng: ${fullName.trim()}`,
      `Số điện thoại: ${phone.trim()}`,
      `Loại yêu cầu: ${orderType}`,
      `Nội dung chi tiết: ${content.trim() || 'Nhờ bếp tư vấn định lượng phù hợp'}`,
      `────────────────────────`,
      `Nhờ bếp kiểm tra lịch mẻ và phản hồi giúp mình nhé.`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(message);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = message;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }

    setCopiedBulk(true);
    window.setTimeout(() => {
      window.open(zaloUrl, '_blank', 'noopener,noreferrer');
    }, 900);
  };

  const mapSearchUrl = `https://www.openstreetmap.org/search?query=${encodeURIComponent(
    settings.district,
  )}`;

  return (
    <>
      {/* Khu Đặt cỗ · Đơn số lượng nền ảnh tối (#pre-order chuẩn mẫu KWEB #form) */}
      <section
        id="pre-order"
        aria-labelledby="preorder-heading"
        className="relative py-16 md:py-24 bg-[#1B1E1C] text-[#FFFFFF] overflow-hidden"
      >
        <img
          src="/images/products/cha-bo-da-nang.jpg"
          alt=""
          aria-hidden="true"
          loading="lazy"
          className="absolute inset-0 w-full h-full object-cover opacity-28"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#161917]/92 via-[#161917]/84 to-[#161917]/78"
        />

        <div className="relative z-10 wrap">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Cột trái chữ trắng */}
            <div className="lg:col-span-6 min-w-0">
              <p className="m-0 mb-2.5 inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.14em] font-semibold text-[#D99B26]">
                <span>✦</span>
                <span>ORDER</span>
              </p>

              <h2
                id="preorder-heading"
                className="m-0 font-serif text-[27px] min-[380px]:text-[32px] md:text-[42px] leading-[1.16] text-[#FFFFFF]"
              >
                Đặt mâm cỗ · đơn số lượng
                <br className="hidden min-[420px]:inline" />{' '}
                &amp; quà biếu
              </h2>

              <div className="w-8 h-[1.5px] bg-[#FFFFFF]/40 my-5" />

              <p className="m-0 text-[15px] sm:text-[15.5px] font-medium text-[#FFFFFF]/92">
                Để lại ngày giờ cần nhận và số lượng dự kiến, bếp sẽ liên hệ xác
                nhận ngay trong khung giờ mở cửa.
              </p>

              <p className="mt-3 mb-6 text-[14.5px] leading-[1.68] text-[#FFFFFF]/75">
                Nhận chuẩn bị đòn giò lễ 1kg buộc lạt đỏ, khay nem tôm đất chưa
                rán cho tiệc gia đình, hộp quà hút chân không đi máy bay hoặc
                đơn bếp ăn cơ quan. Mỗi ngày bếp chỉ quết số lượng giới hạn theo
                thịt nóng sáng sớm.
              </p>

              <ul className="list-none m-0 p-0 space-y-2.5 text-[14.5px] text-[#FFFFFF]/90">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 mt-1 text-[#D99B26] shrink-0" />
                  <span>Đòn giò lễ 1kg &amp; giò thủ ép khuôn đặt trước 1 ngày</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 mt-1 text-[#D99B26] shrink-0" />
                  <span>Chia sẵn túi hút chân không 250g / 500g kèm nhãn hạn dùng</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 mt-1 text-[#D99B26] shrink-0" />
                  <span>Đơn tập thể từ 1.000.000₫ hỗ trợ phí giao tận nơi</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 mt-1 text-[#D99B26] shrink-0" />
                  <span>Tặng kèm tương ớt Bắc nhà làm &amp; đá gel giữ lạnh</span>
                </li>
              </ul>

              {/* 3 bước quy trình ngang chuẩn mẫu KWEB */}
              <div className="mt-8 pt-6 border-t border-[#FFFFFF]/14 flex flex-col min-[520px]:flex-row min-[520px]:flex-wrap gap-2 text-[12.5px]">
                <span className="px-3.5 py-2 min-[520px]:px-3 min-[520px]:py-1.5 rounded-full bg-[#FFFFFF]/10 border border-[#FFFFFF]/18">
                  1. Điền yêu cầu đặt trước
                </span>
                <span className="px-3.5 py-2 min-[520px]:px-3 min-[520px]:py-1.5 rounded-full bg-[#FFFFFF]/10 border border-[#FFFFFF]/18">
                  2. Tự sao chép &amp; chuyển Zalo
                </span>
                <span className="px-3.5 py-2 min-[520px]:px-3 min-[520px]:py-1.5 rounded-full bg-[#FFFFFF]/10 border border-[#FFFFFF]/18">
                  3. Bếp gọi chốt giờ giao nóng
                </span>
              </div>
            </div>

            {/* Cột phải: Thẻ Form trắng nổi bật chuẩn KWEB */}
            <div className="lg:col-span-6 min-w-0">
              <form
                onSubmit={handleBulkSubmit}
                className="bg-[#FFFFFF] text-[#222423] rounded-[3px] p-5 sm:p-8 lg:p-10 shadow-xl"
              >
                <h3 className="m-0 font-serif text-[21px] sm:text-[24px] text-[#222423]">
                  Yêu cầu đặt cỗ · số lượng
                </h3>
                <p className="mt-1.5 mb-5 sm:mb-6 text-[13.5px] text-[#6E716D]">
                  Nếu đặt lẻ ăn ngay trong ngày, bạn có thể chọn món trực tiếp ở
                  bảng Thực đơn phía trên.
                </p>

                <div className="space-y-4">
                  <div>
                    <label
                      htmlFor="bulk-name"
                      className="block text-[13.5px] font-semibold text-[#222423] mb-1.5"
                    >
                      Họ tên
                    </label>
                    <input
                      id="bulk-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Nhập họ tên người đặt"
                      className="w-full h-11 px-3.5 rounded-[2px] border border-[#222423]/18 bg-[#FFFFFF] text-[16px] text-[#222423]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bulk-phone"
                      className="block text-[13.5px] font-semibold text-[#222423] mb-1.5"
                    >
                      Số điện thoại
                    </label>
                    <input
                      id="bulk-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="090 000 0000"
                      className="w-full h-11 px-3.5 rounded-[2px] border border-[#222423]/18 bg-[#FFFFFF] text-[16px] text-[#222423] price-num"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="bulk-type"
                      className="block text-[13.5px] font-semibold text-[#222423] mb-1.5"
                    >
                      Loại đơn
                    </label>
                    <select
                      id="bulk-type"
                      value={orderType}
                      onChange={(e) => setOrderType(e.target.value)}
                      className="w-full max-w-full min-w-0 truncate h-11 px-3.5 rounded-[2px] border border-[#222423]/18 bg-[#FFFFFF] text-[16px] text-[#222423]"
                    >
                      {ORDER_TYPES.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="bulk-content"
                      className="block text-[13.5px] font-semibold text-[#222423] mb-1.5"
                    >
                      Nội dung cần chuẩn bị
                    </label>
                    <textarea
                      id="bulk-content"
                      rows={3}
                      value={content}
                      onChange={(e) => setContent(e.target.value)}
                      placeholder="Ghi ngày · giờ cần nhận, số mâm cỗ hoặc quy cách chia túi..."
                      className="w-full p-3.5 rounded-[2px] border border-[#222423]/18 bg-[#FFFFFF] text-[16px] text-[#222423] resize-none"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-[13px] text-[#4A4D4A] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={agreed}
                      onChange={(e) => setAgreed(e.target.checked)}
                      className="mt-1 accent-[#283E30] shrink-0"
                    />
                    <span>
                      Đồng ý gửi thông tin để bếp liên hệ báo giá &amp; xác nhận
                      lịch mẻ.
                    </span>
                  </label>

                  {formError && (
                    <p className="m-0 text-[13px] font-medium text-[#B83B2B]">
                      {formError}
                    </p>
                  )}

                  {copiedBulk && (
                    <p className="m-0 p-3 rounded-[2px] bg-[#283E30]/10 text-[#283E30] text-[13.5px] font-medium">
                      ✅ Đã sao chép nội dung yêu cầu! Đang mở Zalo của bếp để
                      bạn nhấn Dán (Paste) và Gửi.
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={!agreed}
                    className="btn-step w-full min-h-12 px-4 py-2.5 rounded-[2px] bg-[#283E30] hover:bg-[#1E3024] disabled:opacity-50 text-[#FFFFFF] text-[14.5px] sm:text-[15px] font-medium cursor-pointer border-0"
                  >
                    Gửi yêu cầu đặt bếp qua Zalo
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      {/* Khu Đường đến · Giờ mở cửa (#visit chuẩn mẫu KWEB #info) */}
      <section
        id="visit"
        aria-labelledby="visit-heading"
        className="py-16 md:py-24 bg-[#F7F5F0]"
      >
        <div className="wrap">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Cột trái: Bảng thông tin 5 hàng kẻ mảnh + Nút bản đồ & Zalo/FB */}
            <div className="lg:col-span-6 min-w-0">
              <p className="m-0 mb-2.5 inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
                <span>✦</span>
                <span>VISIT</span>
              </p>

              <h2
                id="visit-heading"
                className="m-0 font-serif text-[26px] sm:text-[32px] md:text-[40px] leading-[1.16] text-[#222423] pb-5 sm:pb-6 border-b border-[#222423]"
              >
                Đường đến · giờ mở bếp
              </h2>

              <dl className="m-0 divide-y divide-[#222423]/12 border-b border-[#222423]/12 text-[14.5px]">
                <div className="py-3.5 sm:py-4 grid grid-cols-1 min-[480px]:grid-cols-12 gap-1 min-[480px]:gap-3">
                  <dt className="min-[480px]:col-span-4 font-semibold text-[#222423]">
                    Giờ mở bếp
                  </dt>
                  <dd className="min-[480px]:col-span-8 m-0 text-[#4A4D4A]">
                    {settings.hours}
                  </dd>
                </div>

                <div className="py-3.5 sm:py-4 grid grid-cols-1 min-[480px]:grid-cols-12 gap-1 min-[480px]:gap-3">
                  <dt className="min-[480px]:col-span-4 font-semibold text-[#222423]">
                    Ngày nghỉ
                  </dt>
                  <dd className="min-[480px]:col-span-8 m-0 text-[#4A4D4A]">
                    {settings.closedDays}
                  </dd>
                </div>

                <div className="py-3.5 sm:py-4 grid grid-cols-1 min-[480px]:grid-cols-12 gap-1 min-[480px]:gap-3">
                  <dt className="min-[480px]:col-span-4 font-semibold text-[#222423]">
                    Địa chỉ
                  </dt>
                  <dd className="min-[480px]:col-span-8 m-0 text-[#4A4D4A]">
                    {settings.district}
                  </dd>
                </div>

                <div className="py-3.5 sm:py-4 grid grid-cols-1 min-[480px]:grid-cols-12 gap-1 min-[480px]:gap-3">
                  <dt className="min-[480px]:col-span-4 font-semibold text-[#222423]">
                    Giao &amp; Nhận
                  </dt>
                  <dd className="min-[480px]:col-span-8 m-0 text-[#4A4D4A]">
                    Ghé lấy trực tiếp tại quầy hoặc giao hỏa tốc giữ lạnh 1–2 giờ
                  </dd>
                </div>

                <div className="py-3.5 sm:py-4 grid grid-cols-1 min-[480px]:grid-cols-12 gap-1 min-[480px]:gap-3">
                  <dt className="min-[480px]:col-span-4 font-semibold text-[#222423]">
                    Điện thoại
                  </dt>
                  <dd className="min-[480px]:col-span-8 m-0 text-[#4A4D4A] price-num font-medium">
                    <a
                      href={`tel:${settings.hotline.replace(/\s+/g, '')}`}
                      className="text-inherit no-underline hover:text-[#283E30]"
                    >
                      {settings.hotline}
                    </a>
                  </dd>
                </div>
              </dl>

              {/* Hàng nút Chỉ đường + Đặt qua Zalo / Facebook chuẩn mẫu KWEB */}
              <div className="mt-6 grid grid-cols-1 min-[360px]:grid-cols-2 min-[520px]:flex min-[520px]:flex-wrap items-center gap-2.5">
                <a
                  href={mapSearchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-step min-[360px]:col-span-2 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-[2px] bg-[#FFFFFF] border border-[#222423]/20 text-[#222423] text-[13.5px] font-medium no-underline hover:border-[#222423]"
                >
                  <MapPin className="w-4 h-4 text-[#283E30] shrink-0" />
                  <span>Xem khu vực bếp</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-60 shrink-0" />
                </a>

                <a
                  href={zaloUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-step inline-flex items-center justify-center gap-2 h-10 px-3 sm:px-4 rounded-[2px] bg-[#283E30] hover:bg-[#1E3024] text-[#FFFFFF] text-[13.5px] font-medium no-underline whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" />
                  <span>Đặt qua Zalo</span>
                </a>

                <a
                  href={facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-step inline-flex items-center justify-center gap-2 h-10 px-3 sm:px-4 rounded-[2px] bg-[#222423] hover:bg-[#363937] text-[#FFFFFF] text-[13.5px] font-medium no-underline whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Nhắn Facebook</span>
                </a>
              </div>
            </div>

            {/* Cột phải: Không gian đóng gói & Khu vực giao nội thành */}
            <div className="lg:col-span-6 min-w-0">
              <div className="bg-[#EFECE4] border border-[#222423]/12 rounded-[3px] overflow-hidden">
                <div className="aspect-[16/10] overflow-hidden bg-[#E2DEC9]">
                  <img
                    src="/images/products/cha-ram-tom-dat.jpg"
                    alt="Khay đặc sản đóng gói sạch sẽ tại bếp"
                    loading="lazy"
                    className="w-full h-full object-cover block"
                  />
                </div>
                <div className="p-4 sm:p-6 bg-[#FFFFFF] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="m-0 text-[12px] uppercase tracking-[0.1em] font-semibold text-[#283E30]">
                      QUẦY BẾP &amp; GIAO NHANH
                    </p>
                    <p className="m-0 mt-1 font-serif text-[17.5px] sm:text-[19px] text-[#222423]">
                      {settings.district}
                    </p>
                  </div>
                  <a
                    href="#thuc-don"
                    className="btn-step inline-flex items-center justify-center h-10 px-4 rounded-[2px] bg-[#B83B2B] hover:bg-[#9A2E20] text-[#FFFFFF] text-[13.5px] font-medium no-underline shrink-0"
                  >
                    Chọn món giao ngay
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer tối giản màu Olive-Charcoal (#262722 chuẩn mẫu KWEB) */}
      <footer className="bg-[#262722] text-[#FAF7F2]/80 pt-12 pb-20 md:pb-12 text-center text-[13px] leading-[1.8]">
        <div className="wrap space-y-1">
          <p className="m-0 font-serif text-[17px] text-[#FFFFFF]">
            {settings.brandName}
            {settings.brandSubtitle.trim() !== ''
              ? ` — ${settings.brandSubtitle}`
              : ''}
          </p>
          <p className="m-0">
            Địa chỉ: {settings.district} · Điện thoại / Zalo:{' '}
            <span className="price-num">{settings.hotline}</span> · Giờ mở
            bếp: {settings.hours}
          </p>
          <p className="m-0 text-[#FAF7F2]/55">
            © {new Date().getFullYear()} {settings.brandName}. Mẻ giò chả lá
            chuối &amp; nem tươi làm mới mỗi sáng, không hàn the — giao giữ lạnh
            tận cửa trong ngày.
          </p>
        </div>
      </footer>
    </>
  );
}
