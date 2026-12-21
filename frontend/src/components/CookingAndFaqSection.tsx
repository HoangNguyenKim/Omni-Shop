import { AnimatePresence, motion } from 'framer-motion';
import { Phone, Plus } from 'lucide-react';
import { useState } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';

export function CookingAndFaqSection() {
  const { settings } = useSiteSettings();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const telHref = `tel:${settings.hotline.replace(/\s+/g, '')}`;

  const faqItems = settings.faqItems ?? [];
  if (!settings.faqEnabled || faqItems.length === 0) {
    return null;
  }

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
            {settings.faqEyebrow.trim() && (
              <p className="m-0 mb-2.5 inline-flex items-center gap-1.5 text-[11.5px] uppercase tracking-[0.14em] font-semibold text-[#283E30]">
                <span>✦</span>
                <span>{settings.faqEyebrow}</span>
              </p>
            )}

            <h2
              id="faq-heading"
              className="m-0 font-serif text-[28px] sm:text-[32px] md:text-[40px] leading-[1.16] text-[#222423] whitespace-pre-line"
            >
              {settings.faqTitle || 'Câu hỏi thường gặp'}
            </h2>

            {settings.faqDescription.trim() && (
              <p className="mt-4 mb-6 text-[15px] leading-[1.68] text-[#4A4D4A]">
                {settings.faqDescription}
              </p>
            )}

            <a
              href={telHref}
              className="btn-step flex min-[420px]:inline-flex w-full min-[420px]:w-auto items-center justify-center gap-2.5 h-12 px-5 sm:px-6 rounded-[2px] bg-[#222423] hover:bg-[#283E30] text-[#FFFFFF] text-[14.5px] font-medium no-underline"
            >
              <Phone className="w-4 h-4 shrink-0" />
              <span className="price-num">Gọi hỏi {settings.hotline}</span>
            </a>
          </div>

          {/* Cột phải: danh sách câu hỏi động Q.01..Q.N */}
          <div className="lg:col-span-8 space-y-3 min-w-0">
            {faqItems.map((item, idx) => {
              const isOpen = openIndex === idx;
              const code = `Q.${String(idx + 1).padStart(2, '0')}`;
              const isTet = settings.tetThemeEnabled;
              return (
                <div
                  key={item.id || code}
                  className={`rounded-[6px] overflow-hidden transition-colors ${
                    isTet
                      ? isOpen
                        ? 'bg-[#FFFDF8] border border-[#D4A024]/60 border-l-4 border-l-[#9E1B1B] shadow-xs'
                        : 'bg-[#FFFDF8] border border-[#D4A024]/35'
                      : 'bg-[#FFFFFF] border border-[#222423]/10'
                  }`}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="w-full px-4 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-3 sm:gap-4 text-left bg-transparent border-0 cursor-pointer hover:bg-[#FAF9F5] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                      {isTet ? (
                        <span className="price-num shrink-0 px-2 py-0.5 rounded-[4px] bg-[#9E1B1B] border border-[#E5B84B] text-[#F7D57E] font-serif text-[12px] font-bold tracking-wide">
                          {code}
                        </span>
                      ) : (
                        <span className="price-num font-serif text-[13px] sm:text-[13.5px] font-semibold text-[#6E716D] shrink-0">
                          {code}
                        </span>
                      )}
                      <span className="text-[14.5px] sm:text-[15.5px] md:text-[16px] leading-[1.45] font-semibold text-[#222423]">
                        {item.question}
                      </span>
                    </div>

                    <span
                      aria-hidden="true"
                      className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition-transform duration-200 ${
                        isOpen
                          ? isTet
                            ? 'rotate-45 bg-[#9E1B1B] text-[#F7D57E] border-[#E5B84B]'
                            : 'rotate-45 bg-[#283E30] text-[#FFFFFF] border-[#283E30]'
                          : isTet
                            ? 'border-[#D4A024]/60 text-[#9E1B1B]'
                            : 'border-[#222423]/15 text-[#222423]'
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
                        <div className="px-4 pb-4 pt-2 sm:px-6 sm:pb-5 sm:pl-[62px] text-[14.5px] sm:text-[15px] leading-[1.68] text-[#4A4D4A] border-t border-[#222423]/8 break-words whitespace-pre-line">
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
