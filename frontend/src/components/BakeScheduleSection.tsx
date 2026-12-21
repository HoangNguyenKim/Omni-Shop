import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';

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
  const { settings } = useSiteSettings();
  const isTet = settings.tetThemeEnabled;
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const status = computeBatchStatus(now);

  if (isTet) {
    return (
      <section
        id="bake-time"
        aria-labelledby="baketime-heading"
        className="py-14 md:py-20 bg-[#FDF7EC]"
      >
        <div className="wrap">
          <div className="rounded-[14px] overflow-hidden border border-[#D4A024]/55 shadow-md bg-[#FFFDF8] grid grid-cols-1 lg:grid-cols-12">
            {/* Cột trái: Bảng đỏ son có khung viền vàng mảnh bên trong */}
            <div className="lg:col-span-4 bg-gradient-to-b from-[#941616] to-[#781010] text-[#FFF8E7] p-3 sm:p-4 flex">
              <div className="w-full rounded-[10px] border border-[#F4CE6A]/30 p-5 sm:p-7 flex flex-col justify-between gap-6">
                <div>
                  <p className="m-0 mb-3 text-[11px] uppercase tracking-[0.16em] font-semibold text-[#F4CE6A]">
                    BAKE &amp; STEAM TIME · TẾT 2027
                  </p>
                  <h2
                    id="baketime-heading"
                    className="m-0 font-serif text-[28px] sm:text-[32px] leading-[1.18] text-[#FFF9EC]"
                  >
                    Mỗi ngày bốn mẻ,{' '}
                    <span className="italic text-[#F4CE6A]">
                      giò nóng &amp; nem tươi
                    </span>{' '}
                    ra lò
                  </h2>
                  <p className="mt-4 mb-0 text-[13.5px] sm:text-[14px] leading-[1.68] text-[#FFF3D6]/88">
                    Đặt đúng khung giờ để nhận đòn giò còn ấm lá chuối hoặc khay
                    nem tôm vừa cuốn xong. Giờ ra lò có thể xê dịch 10–15 phút
                    tùy lượng đơn mâm cỗ trong ngày.
                  </p>
                </div>

                <div className="pt-4 border-t border-[#F4CE6A]/25 flex items-center justify-between gap-3 text-[12px] sm:text-[12.5px] font-semibold text-[#F4CE6A]">
                  <span>Chuẩn vị Ước Lễ</span>
                  <span>Nóng mới mỗi ngày</span>
                </div>
              </div>
            </div>

            {/* Cột phải: Timeline 4 khung giờ ra lò nối bằng đường kẻ dọc vàng đồng */}
            <div className="lg:col-span-8 bg-[#FFFDF8] p-5 sm:p-8 lg:px-10 lg:py-8 flex flex-col justify-center">
              <div className="relative">
                {/* Đường nối dọc vàng đồng đi qua tâm 4 ô giờ trên màn hình sm+ */}
                <div
                  aria-hidden="true"
                  className="hidden sm:block absolute left-[37px] top-6 bottom-6 w-[1.5px] bg-[#D4A024]/45"
                />

                {BATCH_SLOTS.map((slot, idx) => {
                  const slotMinutes = slot.hour * 60 + slot.minute;
                  const alreadyOut = status.currentMinutes >= slotMinutes;

                  return (
                    <motion.div
                      key={slot.timeLabel}
                      initial={{ opacity: 0, y: 12 }}
                      whileInView={{ opacity: 1, y: 0 }}
                      viewport={{ once: true, amount: 0.25 }}
                      transition={{
                        duration: 0.4,
                        delay: idx * 0.06,
                        ease: SETTLE_EASE,
                      }}
                      className={`py-4 sm:py-5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-5 ${
                        idx < BATCH_SLOTS.length - 1
                          ? 'border-b border-dashed border-[#D4A024]/30'
                          : ''
                      }`}
                    >
                      <div className="flex items-start sm:items-center gap-3.5 sm:gap-5 min-w-0">
                        <span className="relative z-10 price-num shrink-0 w-[74px] h-10 rounded-[6px] bg-[#8E1515] text-[#FFF9EC] font-serif text-[14.5px] font-bold flex items-center justify-center shadow-xs border border-[#F4CE6A]/35">
                          {slot.timeLabel}
                        </span>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="m-0 font-sans text-[15.5px] sm:text-[16px] font-bold text-[#222423]">
                              {slot.name}
                            </h3>
                            <span
                              className={`px-2 py-0.5 rounded-[4px] text-[11px] font-semibold ${
                                alreadyOut
                                  ? 'bg-[#F7E8CC] text-[#8A5A12]'
                                  : 'bg-[#9E1B1B] text-[#FFF6DF]'
                              }`}
                            >
                              {alreadyOut ? 'Ra lò rồi' : 'Sắp ra lò'}
                            </span>
                          </div>
                          <p className="m-0 mt-1 text-[13px] sm:text-[13.5px] leading-[1.5] text-[#6E716D]">
                            {slot.items}
                          </p>
                        </div>
                      </div>

                      <a
                        href="#thuc-don"
                        className="btn-step shrink-0 self-start sm:self-center inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[6px] border border-[#9E1B1B]/28 bg-[#FFFDF8] hover:bg-[#9E1B1B] text-[#9E1B1B] hover:text-[#FFF9EC] text-[12.5px] font-semibold no-underline whitespace-nowrap"
                      >
                        <span>Giữ suất</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </a>
                    </motion.div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      id="bake-time"
      aria-labelledby="baketime-heading"
      className="py-16 md:py-24 bg-[#F7F5F0] border-t border-b border-[#222423]/10"
    >
      <div className="wrap">
        {/* Hàng trên 2 cột chuẩn KWEB (#bake) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-end pb-10 sm:pb-12 border-b border-[#222423]/12">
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

          <div className="lg:col-span-6">
            <p className="m-0 text-[15px] leading-[1.68] text-[#4A4D4A]">
              Đặt đúng khung giờ để nhận đòn giò còn ấm lá chuối hoặc khay nem
              tôm vừa cuốn xong. Giờ ra lò có thể xê dịch 10–15 phút tùy lượng
              đơn mâm cỗ trong ngày.
            </p>
          </div>
        </div>

        {/* Hàng dưới: Lịch 4 mẻ ngang */}
        <div className="pt-8 sm:pt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 sm:gap-6">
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
                <div className="flex items-center justify-between sm:justify-start gap-2 mb-2">
                  <span className="price-num text-[13.5px] font-bold tracking-[0.03em] text-[#283E30] shrink-0">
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
