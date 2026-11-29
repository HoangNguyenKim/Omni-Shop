import { AnimatePresence, motion } from 'framer-motion';
import { Phone, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';

const FAQ_ITEMS = [
  {
    code: 'Q.01',
    question:
      'Rán nem tôm đất & chả ram chưa rán thế nào để vỏ giòn lâu không ngấm mỡ?',
    answer:
      'Khi lấy từ ngăn đông ra chỉ cần để 8–10 phút cho tách rời từng cuốn (không rã đông nhão). Thả vào chảo dầu ấm vừa (160°C), rán lửa nhỏ đều 5–7 phút rồi nhích lửa lớn 20 giây cuối để ép dầu thừa ra ngoài. Nếu dùng nồi chiên không dầu: phết lớp dầu mỏng, quay 175°C trong 8 phút rồi lật mặt thêm 4 phút.',
  },
  {
    code: 'Q.02',
    question:
      'Giò lụa lá chuối & chả bò không hàn the bảo quản tủ lạnh được bao lâu?',
    answer:
      'Ở ngăn mát (2–4°C), giữ nguyên lớp lá chuối bọc quanh phần chưa cắt sẽ dùng ngon trong 5–7 ngày; trước bữa ăn có thể hấp cách thủy 5 phút cho giò mềm thơm như mới. Ở ngăn đông (-18°C), hút chân không giữ trọn vị trong 30 ngày.',
  },
  {
    code: 'Q.03',
    question: 'Quy trình chốt đơn qua Zalo / Facebook trên web hoạt động thế nào?',
    answer:
      'Khi bạn chọn món trong giỏ, điền thông tin nhận hàng và bấm đặt qua Zalo hoặc Facebook, hệ thống sẽ tự động tổng hợp và sao chép sẵn toàn bộ danh sách món, số lượng, tổng tiền và địa chỉ vào bộ nhớ tạm rồi mở khung chat của bếp — bạn chỉ cần nhấn Dán (Paste) và Gửi.',
  },
  {
    code: 'Q.04',
    question: 'Đặt mâm cỗ cúng hoặc quà biếu số lượng lớn cần báo trước bao lâu?',
    answer:
      'Với đơn lẻ ăn gia đình 1–3kg, bếp luôn có sẵn trong 4 mẻ mỗi ngày. Với đơn mâm cỗ từ 5kg hoặc đòn giò lễ 1kg buộc lạt đỏ biếu Tết/cơ quan, bạn nên nhắn trước 1 ngày để bếp chuẩn bị mẻ thịt sáng sớm riêng.',
  },
  {
    code: 'Q.05',
    question: 'Giao hàng nội thành các món nem chưa rán có sợ bị chảy nước không?',
    answer:
      'Mọi đơn có nem tôm chưa rán, chả ram hoặc chả cốm đều được bếp đóng trong hộp cứng lót màng chống dính kèm túi giữ nhiệt và đá gel sạch, giao hỏa tốc nội thành trong 1–2 giờ nên luôn khô ráo mát lạnh.',
  },
  {
    code: 'Q.06',
    question: 'Nhà có trẻ nhỏ muốn đặt giò chả ít tiêu cay có được không?',
    answer:
      'Giò lụa lá chuối, chả cốm làng Vòng và chả quế của bếp vị thanh dịu rất hợp cho bé. Riêng chả bò Đà Nẵng có tiêu hạt đậm vị — nếu cần mẻ ít tiêu riêng, bạn ghi chú vào ô Ghi chú bếp khi đặt trước 1 buổi nhé.',
  },
];

export function CookingAndFaqSection() {
  const { settings } = useSiteSettings();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const telHref = `tel:${settings.hotline.replace(/\s+/g, '')}`;

  return (
    <section
      id="faq"
      aria-labelledby="faq-heading"
      className="py-16 md:py-24 bg-[#EFECE4] border-t border-[#222423]/10"
    >
      <div className="wrap">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Cột trái Sticky chuẩn mẫu KWEB (#faq) */}
          <div className="lg:col-span-4 lg:sticky lg:top-28">
            <p className="m-0 mb-2.5 inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
              <span>✦</span>
              <span>CẨM NANG &amp; FAQ</span>
            </p>

            <h2
              id="faq-heading"
              className="m-0 font-serif text-[28px] sm:text-[32px] md:text-[40px] leading-[1.16] text-[#222423]"
            >
              Câu hỏi
              <br />
              thường gặp
            </h2>

            <p className="mt-4 mb-6 text-[15px] leading-[1.68] text-[#4A4D4A]">
              Hướng dẫn chiên nem tôm giòn rụm, thời hạn bảo quản giò chả không
              hàn the và cách đặt giao nhanh. Điều chưa có ở đây xin cứ gọi bếp.
            </p>

            <a
              href={telHref}
              className="btn-step flex min-[420px]:inline-flex w-full min-[420px]:w-auto items-center justify-center gap-2.5 h-12 px-5 sm:px-6 rounded-[2px] bg-[#222423] hover:bg-[#283E30] text-[#FFFFFF] text-[14.5px] font-medium no-underline"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span className="price-num">Gọi hỏi {settings.hotline}</span>
            </a>
          </div>

          {/* Cột phải: 6 thẻ trắng bo nhẹ Q.01..Q.06 chuẩn KWEB */}
          <div className="lg:col-span-8 space-y-3 min-w-0">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={item.code}
                  className="bg-[#FFFFFF] border border-[#222423]/10 rounded-[6px] overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full px-4 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-3 sm:gap-4 text-left bg-transparent border-0 cursor-pointer hover:bg-[#FAF9F5] transition-colors"
                  >
                    <div className="flex items-baseline gap-2.5 sm:gap-3.5 min-w-0">
                      <span className="price-num font-serif text-[13px] sm:text-[13.5px] font-semibold text-[#6E716D] shrink-0">
                        {item.code}
                      </span>
                      <span className="text-[14.5px] sm:text-[15.5px] md:text-[16px] leading-[1.45] font-semibold text-[#222423]">
                        {item.question}
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`w-7 h-7 rounded-full border border-[#222423]/15 flex items-center justify-center text-[#222423] shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-45 bg-[#283E30] text-[#FFFFFF] border-[#283E30]' : ''
                      }`}
                    >
                      <Plus className="w-4 h-4" />
                    </span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <div className="px-4 pb-4 pt-2 sm:px-6 sm:pb-5 sm:pl-[62px] text-[14.5px] sm:text-[15px] leading-[1.68] text-[#4A4D4A] border-t border-[#222423]/8 break-words">
                          {item.answer}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
