import { motion, useInView, useReducedMotion } from 'framer-motion';
import { Calendar, Check, CheckCircle2, Clock, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { TetBlossomBranchSvg } from './Tet2027Theme';
import { FALLBACK_SITE_SETTINGS } from '../data/fallbackCatalog';

const SETTLE_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const STAT_ICONS = [Calendar, Sparkles, Clock, CheckCircle2] as const;

function CountUpStat({
  target,
  suffix,
}: {
  target: number;
  suffix: string;
}) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, amount: 0.5 });
  const prefersReducedMotion = useReducedMotion();
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (prefersReducedMotion) {
      setValue(target);
      return;
    }

    let start: number | null = null;
    const duration = 1100;
    let rafId = 0;

    const tick = (now: number) => {
      if (start === null) start = now;
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(Math.round(eased * target));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [inView, target, prefersReducedMotion]);

  return (
    <span ref={ref} className="price-num">
      {value}
      {suffix}
    </span>
  );
}

export function StatStripAndStory() {
  const { settings } = useSiteSettings();
  const stats =
    settings.stats.length > 0 ? settings.stats : FALLBACK_SITE_SETTINGS.stats;
  const bullets = settings.aboutBullets.filter((item) => item.trim() !== '');

  return (
    <section
      id="about"
      aria-labelledby="about-heading"
      className="relative overflow-hidden bg-[#F7F5F0] pb-16 md:pb-24"
    >
      {settings.tetThemeEnabled && (
        <TetBlossomBranchSvg
          variant="dao"
          className="hidden sm:block pointer-events-none absolute top-2 right-0 w-36 h-24 md:w-44 md:h-28 opacity-75"
        />
      )}
      {/* Dải 4 cột chỉ số đếm (.op-statbar chuẩn KWEB — tự ẩn khi bật Tết vì đã thay bằng dải 4 ô đếm ngược ngay dưới Banner) */}
      <div className="wrap">
        {!settings.tetThemeEnabled && (
          <div className="grid grid-cols-2 lg:grid-cols-4 py-6 sm:py-10 md:py-12 border-b border-[#222423]/12">
            {stats.map((item, idx) => {
              const Icon = STAT_ICONS[idx % STAT_ICONS.length];
              return (
                <div
                  key={`${idx}-${item.caption}`}
                  className={`px-2.5 py-4 sm:px-4 lg:py-3 text-center flex flex-col items-center ${
                    idx < stats.length - 1
                      ? 'lg:border-r lg:border-[#222423]/12'
                      : ''
                  } ${idx % 2 === 0 ? 'border-r border-[#222423]/12' : ''} ${
                    idx < 2 ? 'border-b border-[#222423]/12 lg:border-b-0' : ''
                  }`}
                >
                  <Icon
                    className="w-5 h-5 text-[#283E30] mb-2.5 sm:mb-3 shrink-0"
                    strokeWidth={1.6}
                  />
                  <p className="m-0 font-serif text-[22px] min-[380px]:text-[26px] md:text-[38px] leading-none text-[#222423] font-medium whitespace-nowrap">
                    <CountUpStat target={item.target} suffix={item.suffix} />
                  </p>
                  <p className="m-0 mt-2 sm:mt-2.5 text-[12px] min-[380px]:text-[13px] leading-[1.45] text-[#6E716D]">
                    {item.caption}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {/* Khối Chuyện nghề (#about) chia 2 cột trái - phải chuẩn KWEB */}
        <div className="pt-10 sm:pt-14 md:pt-20 grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10 lg:gap-14 items-center">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.6, ease: SETTLE_EASE }}
            className="lg:col-span-6"
          >
            <p className="m-0 mb-3 inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
              <span>✦</span>
              <span>CHUYỆN BẾP</span>
            </p>

            <h2
              id="about-heading"
              className="m-0 font-serif text-[22px] min-[380px]:text-[25px] sm:text-[31px] lg:text-[34px] xl:text-[38px] leading-[1.2] sm:leading-[1.18] text-[#222423]"
            >
              {settings.aboutTitleLine1}
              {settings.aboutTitleLine2.trim() !== '' && (
                <>
                  {' '}
                  <br className="hidden sm:inline" />
                  {settings.aboutTitleLine2}
                </>
              )}
            </h2>

            {settings.aboutLead1.trim() !== '' && (
              <p className="mt-4 sm:mt-5 mb-0 text-[15px] sm:text-[15.5px] leading-[1.7] text-[#4A4D4A]">
                {settings.aboutLead1}
              </p>
            )}

            {settings.aboutLead2.trim() !== '' && (
              <p className="mt-3.5 mb-0 text-[15px] sm:text-[15.5px] leading-[1.7] text-[#4A4D4A]">
                {settings.aboutLead2}
              </p>
            )}

            {bullets.length > 0 && (
              <ul className="list-none m-0 mt-6 p-0 space-y-2.5 text-[14.5px] sm:text-[15px] leading-[1.55] font-medium text-[#222423]">
                {bullets.map((bullet, idx) => (
                  <li key={`${idx}-${bullet}`} className="flex items-start gap-2.5">
                    <Check
                      className="w-4 h-4 mt-1 text-[#283E30] shrink-0"
                      strokeWidth={2.4}
                    />
                    <span>{bullet}</span>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 22 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{ duration: 0.65, delay: 0.1, ease: SETTLE_EASE }}
            className="lg:col-span-6"
          >
            <div className="overflow-hidden rounded-[3px] bg-[#EFECE4] aspect-[4/3] border border-[#222423]/10">
              <img
                src={settings.aboutImageUrl}
                alt={`Không gian bếp ${settings.brandName}`}
                loading="lazy"
                className="photo-zoom w-full h-full object-cover block hover:scale-105"
              />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
