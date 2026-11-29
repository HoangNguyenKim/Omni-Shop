import { motion } from 'framer-motion';

const SETTLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const REVIEWS = [
  {
    no: 'No. 01',
    tiltClass: 'md:-rotate-1',
    quote:
      'Ghé đặt thử một đòn giò lụa lá chuối ăn xôi sáng mà giờ tuần nào nhà cũng lấy đều. Để ngăn mát bốn ngày cắt ra vẫn thơm dịu mùi lá chuối luộc.',
    author: '— Chị Thanh Hương · Khách quen quận Đống Đa',
  },
  {
    no: 'No. 02',
    tiltClass: 'md:rotate-1',
    quote:
      'Hộp nem tôm đất chưa rán có lót sẵn màng ngăn từng cuốn nên chiều đi làm về gắp thả chảo 6 phút là xong đĩa nem giòn rụm, trẻ con mê tít.',
    author: '— Anh Minh Đức · Đặt định kỳ cho bữa tối',
  },
  {
    no: 'No. 03',
    tiltClass: 'md:-rotate-1',
    quote:
      'Đặt 12 phần chả bò Đà Nẵng và giò thủ làm quà biếu tất niên được bếp hút chân không, buộc lạt chỉn chu đúng giờ hẹn nên chia rất tiện.',
    author: '— Cô Bích Ngọc · Khách đặt đơn số lượng',
  },
];

export function CustomerReviewsSection() {
  return (
    <section
      id="danh-gia"
      aria-labelledby="review-heading"
      className="py-16 md:py-24 bg-[#F7F5F0]"
    >
      <div className="wrap">
        <div className="mb-10 md:mb-14">
          <p className="m-0 mb-2.5 inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
            <span>✦</span>
            <span>REVIEW</span>
          </p>
          <h2
            id="review-heading"
            className="m-0 font-serif text-[28px] sm:text-[34px] md:text-[42px] leading-[1.15] text-[#222423]"
          >
            Khách nói gì
          </h2>
        </div>

        {/* 3 thẻ ghi chú giấy trắng dán băng keo mờ trên đỉnh chuẩn mẫu KWEB */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-7 pt-3">
          {REVIEWS.map((r, idx) => (
            <motion.blockquote
              key={r.no}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{
                duration: 0.55,
                delay: idx * 0.1,
                ease: SETTLE_EASE,
              }}
              className={`relative m-0 bg-[#FFFFFF] border border-[#222423]/10 p-5 pt-8 sm:p-7 sm:pt-9 md:p-5 md:pt-8 lg:p-7 lg:pt-9 shadow-sm flex flex-col justify-between transition-transform duration-300 md:hover:rotate-0 md:hover:-translate-y-1 ${r.tiltClass}`}
            >
              {/* Miếng băng keo giấy dán giữa mép trên */}
              <span
                aria-hidden="true"
                className="masking-tape absolute -top-3 left-1/2 -translate-x-1/2 w-20 h-6 -rotate-1"
              />

              <div>
                <div className="flex justify-end mb-2.5 sm:mb-3">
                  <span className="price-num text-[12px] font-semibold text-[#6E716D]">
                    {r.no}
                  </span>
                </div>

                <p className="m-0 font-serif text-[16.5px] sm:text-[17.5px] md:text-[16px] lg:text-[17.5px] leading-[1.62] text-[#222423]">
                  {r.quote}
                </p>
              </div>

              <footer className="mt-5 sm:mt-6 pt-3.5 sm:pt-4 border-t border-dotted border-[#222423]/25 text-[13px] sm:text-[13.5px] text-[#6E716D]">
                {r.author}
              </footer>
            </motion.blockquote>
          ))}
        </div>
      </div>
    </section>
  );
}
