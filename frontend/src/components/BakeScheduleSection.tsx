import { motion } from 'framer-motion';
import { useEffect, useState } from 'react';

const SETTLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface BatchSlot {
  hour: number;
  minute: number;
  timeLabel: string;
  name: string;
  items: string;
}

const BATCH_SLOTS: BatchSlot[] = [
  {
    hour: 5,
    minute: 30,
    timeLabel: '05:30',
    name: 'Mẻ giò đầu ngày',
    items: 'Giò lụa lá chuối Ước Lễ · Chả quế nướng ống tre vừa hấp nóng.',
  },
  {
    hour: 9,
    minute: 30,
    timeLabel: '09:30',
    name: 'Mẻ cuốn tươi trưa',
    items: 'Nem tôm đất chưa rán · Chả ram tôm đất Bình Định đóng hộp mát.',
  },
  {
    hour: 14,
    minute: 30,
    timeLabel: '14:30',
    name: 'Mẻ chiều tan tầm',
    items: 'Chả bò Đà Nẵng tiêu hạt · Chả cốm làng Vòng hấp sơ cho bữa tối.',
  },
  {
    hour: 16,
    minute: 30,
    timeLabel: '16:30',
    name: 'Mẻ ủ & đóng cỗ',
    items: 'Nem chua lá ổi đủ độ chua · Giò thủ xào mộc nhĩ ép khuôn giòn.',
  },
];

function computeBatchStatus(now: Date) {
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  for (const slot of BATCH_SLOTS) {
    const slotMin = slot.hour * 60 + slot.minute;
    if (currentMinutes < slotMin) {
      const diff = slotMin - currentMinutes;
      const h = Math.floor(diff / 60);
      const m = diff % 60;
      const countdown = h > 0 ? `${h} giờ ${m} phút` : `${m} phút`;
      return {
        bannerText: `Mẻ tiếp theo lúc ${slot.timeLabel} (${slot.name}) · còn ${countdown}`,
        isFinishedToday: false,
        currentMinutes,
      };
    }
  }

  return {
    bannerText:
      'Hôm nay đã ra đủ 4 mẻ · Mẻ giò nóng đầu tiên ngày mai lúc 05:30',
    isFinishedToday: true,
    currentMinutes,
  };
}

export function BakeScheduleSection() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const status = computeBatchStatus(now);

  return (
    <section
      id="bake-time"
      aria-labelledby="baketime-heading"
      className="py-16 md:py-24 bg-[#F7F5F0] border-t border-b border-[#222423]/10"
    >
      <div className="wrap">
        {/* Hàng trên 2 cột chuẩn KWEB (#bake) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start pb-10 sm:pb-12 border-b border-[#222423]/12">
          <div className="lg:col-span-6">
            <p className="m-0 mb-2.5 inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
              <span>✦</span>
              <span>BAKE &amp; STEAM TIME</span>
            </p>
            <h2
              id="baketime-heading"
              className="m-0 font-serif text-[26px] sm:text-[32px] md:text-[42px] leading-[1.18] sm:leading-[1.16] text-[#222423]"
            >
              Mỗi ngày bốn mẻ,{' '}
              <br className="hidden min-[380px]:inline" />
              giò nóng &amp; nem tươi ra lò
            </h2>
          </div>

          <div className="lg:col-span-6 space-y-4">
            <p className="m-0 text-[15px] leading-[1.68] text-[#4A4D4A]">
              Đặt đúng khung giờ để nhận đòn giò còn ấm lá chuối hoặc khay nem
              tôm vừa cuốn xong. Giờ ra lò có thể xê dịch 10–15 phút tùy lượng
              đơn mâm cỗ trong ngày.
            </p>

            {/* Viên thuốc trạng thái mẻ trực tiếp (Live Status Pill) */}
            <div className="inline-flex items-start sm:items-center gap-2.5 max-w-full px-3.5 py-2.5 sm:px-4 rounded-[8px] sm:rounded-full bg-[#FFFFFF] border border-[#222423]/14 text-[13px] sm:text-[13.5px] leading-[1.45] text-[#222423] shadow-2xs">
              <span
                className={`w-2.5 h-2.5 mt-1.5 sm:mt-0 rounded-full shrink-0 ${
                  status.isFinishedToday
                    ? 'bg-[#283E30]'
                    : 'bg-[#B83B2B] animate-pulse'
                }`}
              />
              <span className="price-num font-medium">{status.bannerText}</span>
            </div>
          </div>
        </div>

        {/* Hàng dưới: Lịch 4 mẻ ngang chuẩn KWEB */}
        <div className="pt-8 sm:pt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {BATCH_SLOTS.map((slot, idx) => {
            const slotMinutes = slot.hour * 60 + slot.minute;
            const alreadyOut = status.currentMinutes >= slotMinutes;

            return (
              <motion.div
                key={slot.timeLabel}
                initial={{ opacity: 0, y: 18 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{
                  duration: 0.48,
                  delay: idx * 0.08,
                  ease: SETTLE_EASE,
                }}
                className="pb-5 border-b border-[#222423]/10 last:border-b-0 last:pb-0 sm:pb-0 sm:border-b-0"
              >
                <div className="flex items-center justify-between sm:justify-start gap-2 mb-1.5">
                  <span className="price-num text-[13px] font-semibold tracking-[0.03em] text-[#283E30] shrink-0">
                    {slot.timeLabel}
                  </span>
                  <span
                    className={`shrink-0 whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-medium border ${
                      alreadyOut
                        ? 'bg-[#EFECE4] text-[#4A4D4A] border-[#222423]/15'
                        : 'bg-[#283E30]/10 text-[#283E30] border-[#283E30]/25'
                    }`}
                  >
                    {alreadyOut ? 'Ra lò rồi' : 'Sắp ra lò'}
                  </span>
                </div>

                <h3 className="m-0 mb-1.5 font-serif text-[19px] sm:text-[20px] leading-[1.26] text-[#222423]">
                  {slot.name}
                </h3>

                <p className="m-0 text-[14px] leading-[1.62] text-[#6E716D]">
                  {slot.items}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
