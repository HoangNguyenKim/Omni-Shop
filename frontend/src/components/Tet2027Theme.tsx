import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, Clock, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import type { TetWishConfig } from '../types/shop';

const TET_2027_TARGET_MS = new Date('2027-02-06T00:00:00+07:00').getTime();

function computeTetCountdown() {
  const diff = TET_2027_TARGET_MS - Date.now();
  if (diff <= 0) {
    return { arrived: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  }
  const totalSeconds = Math.floor(diff / 1000);
  const days = Math.floor(totalSeconds / (60 * 60 * 24));
  const hours = Math.floor((totalSeconds % (60 * 60 * 24)) / (60 * 60));
  const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
  const seconds = totalSeconds % 60;
  return { arrived: false, days, hours, minutes, seconds };
}

/**
 * Linh vật Con Dê — Xuân Đinh Mùi 2027
 */
export function GoatMascot2027Svg({ className = 'w-24 h-24' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Linh vật Con Dê Đinh Mùi 2027"
    >
      <circle cx="70" cy="70" r="64" fill="#9E1B1B" stroke="#E5B84B" strokeWidth="2.5" />
      <circle
        cx="70"
        cy="70"
        r="58"
        stroke="#E5B84B"
        strokeWidth="1"
        strokeDasharray="4 4"
        opacity="0.7"
      />
      <path
        d="M22 86C26 80 35 80 39 85C42 82 48 83 50 87H20C20 86.5 21 86.2 22 86Z"
        fill="#E5B84B"
        opacity="0.32"
      />
      <path
        d="M92 44C95 39 103 39 106 43C109 41 114 42 116 45H90C90 44.6 91 44.3 92 44Z"
        fill="#E5B84B"
        opacity="0.32"
      />
      <path
        d="M54 44C47 32 34 29 29 36C26 40 31 45 36 42C39 40 44 43 47 49"
        stroke="#E5B84B"
        strokeWidth="5.5"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d="M86 44C93 32 106 29 111 36C114 40 109 45 104 42C101 40 96 43 93 49"
        stroke="#E5B84B"
        strokeWidth="5.5"
        strokeLinecap="round"
        fill="none"
      />
      <ellipse cx="42" cy="54" rx="11" ry="5.5" transform="rotate(-18 42 54)" fill="#FBF3E0" stroke="#D4A024" strokeWidth="1.5" />
      <ellipse cx="42" cy="54.5" rx="6.5" ry="2.8" transform="rotate(-18 42 54.5)" fill="#F2B5A7" />
      <ellipse cx="98" cy="54" rx="11" ry="5.5" transform="rotate(18 98 54)" fill="#FBF3E0" stroke="#D4A024" strokeWidth="1.5" />
      <ellipse cx="98" cy="54.5" rx="6.5" ry="2.8" transform="rotate(18 98 54.5)" fill="#F2B5A7" />
      <path
        d="M44 92C44 80 55 75 70 75C85 75 96 80 96 92V114C88 120 79 124 70 124C61 124 52 120 44 114V92Z"
        fill="#C62828"
        stroke="#E5B84B"
        strokeWidth="2"
      />
      <path d="M53 84L70 96L87 84" stroke="#E5B84B" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="70" cy="103" r="9" fill="#E5B84B" stroke="#9E1B1B" strokeWidth="1.5" />
      <rect x="67.2" y="100.2" width="5.6" height="5.6" fill="#9E1B1B" />
      <path
        d="M47 56C47 43 57 38 70 38C83 38 93 43 93 56C93 70 84 82 70 84C56 82 47 70 47 56Z"
        fill="#FFF9EC"
        stroke="#D4A024"
        strokeWidth="1.8"
      />
      <path
        d="M59 43C62 36 69 35 72 40C75 36 81 38 81 43C77 45 63 45 59 43Z"
        fill="#FFFDF7"
        stroke="#E5B84B"
        strokeWidth="1.2"
      />
      <path d="M56 59C58 56 62 56 64 59" stroke="#2A1A17" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M76 59C78 56 82 56 84 59" stroke="#2A1A17" strokeWidth="2.4" strokeLinecap="round" />
      <ellipse cx="54" cy="65" rx="4.5" ry="2.8" fill="#E57373" opacity="0.55" />
      <ellipse cx="86" cy="65" rx="4.5" ry="2.8" fill="#E57373" opacity="0.55" />
      <path d="M67 66L70 69L73 66" stroke="#8C3B2B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M64 72C66.5 75 73.5 75 76 72" stroke="#8C3B2B" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M65 82C65 88 68 92 70 93C72 92 75 88 75 82"
        fill="#FFF9EC"
        stroke="#D4A024"
        strokeWidth="1.4"
      />
      <g transform="translate(86 88) rotate(12)">
        <rect x="0" y="0" width="16" height="22" rx="2.5" fill="#D32F2F" stroke="#F7D57E" strokeWidth="1.4" />
        <path d="M0 6L8 11L16 6" stroke="#F7D57E" strokeWidth="1.2" fill="none" />
        <circle cx="8" cy="11" r="2.6" fill="#F7D57E" />
      </g>
    </svg>
  );
}

/**
 * Bánh Chưng Xanh buộc lạt đỏ truyền thống
 */
export function BanhChungSvg({ className = 'w-14 h-14' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="Bánh chưng xanh buộc lạt đỏ"
    >
      <ellipse cx="40" cy="62" rx="33" ry="10" fill="#F5E6C8" stroke="#D4A024" strokeWidth="1.5" />
      <rect x="16" y="16" width="48" height="44" rx="6" fill="#23533A" stroke="#173827" strokeWidth="2" />
      <rect x="19" y="19" width="42" height="36" rx="4" fill="#2F6B4B" />
      <path d="M22 22L58 52M58 22L22 52" stroke="#1E4B34" strokeWidth="1.2" opacity="0.55" />
      <rect x="16" y="29" width="48" height="3.2" fill="#D4352B" />
      <rect x="16" y="44" width="48" height="3.2" fill="#D4352B" />
      <rect x="30" y="16" width="3.2" height="44" fill="#D4352B" />
      <rect x="46.8" y="16" width="3.2" height="44" fill="#D4352B" />
      <circle cx="31.6" cy="30.6" r="2.2" fill="#F4C95D" />
      <circle cx="48.4" cy="30.6" r="2.2" fill="#F4C95D" />
      <circle cx="31.6" cy="45.6" r="2.2" fill="#F4C95D" />
      <circle cx="48.4" cy="45.6" r="2.2" fill="#F4C95D" />
      <g transform="translate(59 17)">
        <circle cx="0" cy="-4" r="3" fill="#F5C542" />
        <circle cx="3.8" cy="-1.2" r="3" fill="#F5C542" />
        <circle cx="2.3" cy="3.2" r="3" fill="#F5C542" />
        <circle cx="-2.3" cy="3.2" r="3" fill="#F5C542" />
        <circle cx="-3.8" cy="-1.2" r="3" fill="#F5C542" />
        <circle cx="0" cy="0" r="1.8" fill="#B82925" />
      </g>
    </svg>
  );
}

/**
 * Biểu tượng Bánh Chưng mảnh đặt ở tâm Con dấu xoay Hero phiên bản Tết
 */
export function TetBanhChungSealIcon({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect x="8" y="8" width="24" height="24" rx="3.5" fill="#23533A" stroke="#F4CE6A" strokeWidth="1.6" />
      <line x1="8" y1="16" x2="32" y2="16" stroke="#E53935" strokeWidth="2" />
      <line x1="8" y1="24" x2="32" y2="24" stroke="#E53935" strokeWidth="2" />
      <line x1="16" y1="8" x2="16" y2="32" stroke="#E53935" strokeWidth="2" />
      <line x1="24" y1="8" x2="24" y2="32" stroke="#E53935" strokeWidth="2" />
      <circle cx="20" cy="20" r="2.2" fill="#F4CE6A" />
    </svg>
  );
}

/**
 * Cành Mai vàng / Hoa Đào hồng nét mảnh đặt góc trên-phải thẻ Thực đơn & Chuyện Bếp
 */
export function TetBlossomBranchSvg({
  variant = 'mai',
  className = 'w-32 h-24',
}: {
  variant?: 'mai' | 'dao';
  className?: string;
}) {
  const petalColor = variant === 'mai' ? '#F2BE38' : '#E88DA1';
  const centerColor = variant === 'mai' ? '#B82925' : '#D4A024';

  const blossoms = [
    { x: 118, y: 24, s: 1 },
    { x: 84, y: 38, s: 0.85 },
    { x: 52, y: 26, s: 0.72 },
    { x: 132, y: 58, s: 0.8 },
    { x: 100, y: 62, s: 0.68 },
  ];

  return (
    <svg
      viewBox="0 0 160 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Cành cây nét mảnh uốn nhẹ từ góc phải trên */}
      <path
        d="M158 6C136 18 118 26 94 36C72 45 48 44 26 52"
        stroke="#7D4A35"
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.72"
      />
      <path
        d="M126 22C120 38 112 52 96 66"
        stroke="#7D4A35"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.65"
      />
      <path
        d="M84 38C74 28 62 24 46 24"
        stroke="#7D4A35"
        strokeWidth="1.4"
        strokeLinecap="round"
        opacity="0.6"
      />
      {/* Nụ hoa nhỏ */}
      <circle cx="34" cy="49" r="3" fill={petalColor} opacity="0.85" />
      <circle cx="68" cy="43" r="2.6" fill={petalColor} opacity="0.8" />
      {/* Các bông hoa 5 cánh */}
      {blossoms.map((b, idx) => (
        <g key={idx} transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
          <circle cx="0" cy="-6" r="4.5" fill={petalColor} />
          <circle cx="5.7" cy="-1.8" r="4.5" fill={petalColor} />
          <circle cx="3.5" cy="4.8" r="4.5" fill={petalColor} />
          <circle cx="-3.5" cy="4.8" r="4.5" fill={petalColor} />
          <circle cx="-5.7" cy="-1.8" r="4.5" fill={petalColor} />
          <circle cx="0" cy="0" r="2.5" fill={centerColor} />
        </g>
      ))}
    </svg>
  );
}

/**
 * Đường kẻ ngăn mục kiểu hoa văn chữ Triện / mây vàng đồng + đồng tiền vàng nhỏ ở giữa
 */
export function TetSectionDivider({ enabled }: { enabled: boolean }) {
  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="w-full py-2.5 bg-[#FDF7EC] flex items-center justify-center overflow-hidden"
    >
      <div className="wrap flex items-center gap-3">
        <div className="flex-1 h-[1.5px] bg-gradient-to-r from-transparent via-[#D4A024]/55 to-[#D4A024]/80" />
        <div className="flex items-center gap-2 shrink-0 text-[#B82925]">
          <span className="w-1.5 h-1.5 rotate-45 bg-[#D4A024]" />
          <svg viewBox="0 0 28 28" className="w-6 h-6" fill="none">
            <circle cx="14" cy="14" r="11" stroke="#D4A024" strokeWidth="1.6" fill="#9E1B1B" />
            <circle cx="14" cy="14" r="8" stroke="#F4CE6A" strokeWidth="0.9" strokeDasharray="2 2" />
            <rect x="11" y="11" width="6" height="6" fill="#F4CE6A" />
          </svg>
          <span className="w-1.5 h-1.5 rotate-45 bg-[#D4A024]" />
        </div>
        <div className="flex-1 h-[1.5px] bg-gradient-to-l from-transparent via-[#D4A024]/55 to-[#D4A024]/80" />
      </div>
    </div>
  );
}

/**
 * Linh vật Con Dê mini cầm bảng "Nhận đặt mâm cỗ Tết" đặt cạnh tiêu đề mục Đặt cỗ
 */
export function GoatPreOrderBadge({ eyebrow }: { eyebrow?: string }) {
  return (
    <div className="flex w-fit max-w-full items-center gap-3.5 px-4 py-2.5 rounded-[10px] bg-[#4A0909]/85 border border-[#F4CE6A]/55 shadow-md mb-5">
      <GoatMascot2027Svg className="w-12 h-12 shrink-0" />
      <div className="min-w-0 leading-tight">
        <p className="m-0 text-[10.5px] uppercase tracking-[0.16em] font-bold text-[#F4CE6A]">
          ✦ XUÂN ĐINH MÙI 2027{eyebrow ? ` · ${eyebrow}` : ''}
        </p>
        <p className="m-0 mt-1 text-[13px] font-semibold text-[#FFF9EC]">
          Nhận đặt mâm cỗ Tết &amp; giò lễ buộc lạt đỏ
        </p>
      </div>
    </div>
  );
}

/**
 * Bao Lì Xì Đỏ Vàng Tết 2027
 */
export function LiXiEnvelopeSvg({
  label = 'Lộc',
  className = 'w-11 h-14',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={`Bao lì xì ${label}`}
    >
      <rect x="4" y="4" width="56" height="80" rx="7" fill="#B81D18" stroke="#E8BE5A" strokeWidth="2.2" />
      <path d="M4 22C18 35 46 35 60 22V11C60 7.1 56.9 4 53 4H11C7.1 4 4 7.1 4 11V22Z" fill="#D32922" />
      <path d="M4 22C18 35 46 35 60 22" stroke="#F4CE6A" strokeWidth="2" />
      <rect
        x="22"
        y="37"
        width="20"
        height="20"
        rx="2"
        transform="rotate(45 32 47)"
        fill="#E8BE5A"
        stroke="#FFF4D2"
        strokeWidth="1.2"
      />
      <text
        x="32"
        y="51"
        textAnchor="middle"
        fill="#8E1612"
        fontSize="11.5"
        fontWeight="700"
        fontFamily="Lora, Georgia, serif"
      >
        {label}
      </text>
      <text
        x="32"
        y="74"
        textAnchor="middle"
        fill="#F4CE6A"
        fontSize="8.5"
        fontWeight="600"
        letterSpacing="1"
      >
        2027
      </text>
    </svg>
  );
}

/**
 * Tràng Pháo Đỏ treo 2 bên góc màn hình
 */
export function FirecrackerStringSvg({ className = 'w-12 h-40' }: { className?: string }) {
  const crackers = [
    { y: 36, rot: -24, x: 14 },
    { y: 46, rot: 22, x: 26 },
    { y: 58, rot: -20, x: 14 },
    { y: 69, rot: 24, x: 26 },
    { y: 81, rot: -22, x: 14 },
    { y: 92, rot: 20, x: 26 },
    { y: 104, rot: -18, x: 14 },
    { y: 115, rot: 22, x: 26 },
  ];

  return (
    <svg
      viewBox="0 0 64 168"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <line x1="32" y1="0" x2="32" y2="146" stroke="#E5B84B" strokeWidth="2" />
      <rect x="21" y="10" width="22" height="22" rx="3" transform="rotate(45 32 21)" fill="#B81D18" stroke="#F4CE6A" strokeWidth="1.8" />
      <text x="32" y="25" textAnchor="middle" fill="#F4CE6A" fontSize="10" fontWeight="700" fontFamily="Lora, serif">
        Tết
      </text>
      {crackers.map((c, idx) => (
        <g key={idx} transform={`translate(${c.x} ${c.y}) rotate(${c.rot})`}>
          <rect x="0" y="0" width="24" height="8.5" rx="2" fill="#C62828" stroke="#F4CE6A" strokeWidth="1" />
          <rect x="2" y="0" width="2.5" height="8.5" fill="#F4CE6A" />
          <rect x="19.5" y="0" width="2.5" height="8.5" fill="#F4CE6A" />
        </g>
      ))}
      <g transform="translate(32 146)">
        <circle cx="0" cy="0" r="4" fill="#F7D57E" />
        <path
          d="M0 -10V-5M0 5V12M-10 0H-5M5 0H10M-7 -7L-4 -4M4 4L8 8M7 -7L4 -4M-4 4L-8 8"
          stroke="#F7D57E"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </g>
    </svg>
  );
}

/**
 * Đèn lồng đỏ vàng mini treo góc thẻ Lịch ra lò & Cột trái FAQ
 */
export function TetLanternMiniSvg({ className = 'w-7 h-10' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 54"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <line x1="18" y1="0" x2="18" y2="8" stroke="#D4A024" strokeWidth="1.6" />
      <rect x="12" y="7" width="12" height="3.2" rx="1" fill="#D4A024" />
      <ellipse cx="18" cy="22" rx="13" ry="12" fill="#B81D18" stroke="#E5B84B" strokeWidth="1.4" />
      <ellipse cx="18" cy="22" rx="7.5" ry="12" stroke="#E5B84B" strokeWidth="1" opacity="0.7" />
      <line x1="18" y1="10" x2="18" y2="34" stroke="#E5B84B" strokeWidth="1" opacity="0.7" />
      <circle cx="18" cy="22" r="3" fill="#F4CE6A" />
      <rect x="12.5" y="33.5" width="11" height="3" rx="1" fill="#D4A024" />
      <path d="M15 36.5V47M18 36.5V51M21 36.5V47" stroke="#D4352B" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Họa tiết mây cát tường vàng đồng mảnh đặt chìm sau tiêu đề Bake & Steam Time
 */
export function TetCloudWatermarkSvg({ className = 'w-44 h-16' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 220 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M12 52C18 40 34 38 42 46C48 34 68 32 78 42C86 35 102 38 106 48H12Z"
        stroke="#D4A024"
        strokeWidth="1.4"
        opacity="0.32"
      />
      <path
        d="M118 34C124 22 142 20 152 28C160 18 180 18 188 29C196 24 208 28 210 36H118Z"
        stroke="#D4A024"
        strokeWidth="1.3"
        opacity="0.28"
      />
      <circle cx="96" cy="22" r="2.2" fill="#D4A024" opacity="0.45" />
      <circle cx="108" cy="18" r="1.5" fill="#B82925" opacity="0.35" />
    </svg>
  );
}

/**
 * Họa tiết góc chữ Triện vàng đồng (chuẩn mẫu hoa văn Tết 4 góc)
 */
export function TetCornerOrnamentSvg({
  position,
  sizeClass = 'w-8 h-8 sm:w-10 sm:h-10',
}: {
  position: 'tl' | 'tr' | 'bl' | 'br';
  sizeClass?: string;
}) {
  // Base SVG vẽ theo góc dưới-trái (bl), lật đối xứng cho 3 góc còn lại
  const posClasses: Record<'tl' | 'tr' | 'bl' | 'br', string> = {
    bl: 'bottom-3 left-3 sm:bottom-5 sm:left-5',
    br: 'bottom-3 right-3 sm:bottom-5 sm:right-5 scale-x-[-1]',
    tl: 'top-3 left-3 sm:top-5 sm:left-5 scale-y-[-1]',
    tr: 'top-3 right-3 sm:top-5 sm:right-5 scale-x-[-1] scale-y-[-1]',
  };

  return (
    <svg
      viewBox="0 0 80 80"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`pointer-events-none absolute text-[#F4CE6A] opacity-90 ${sizeClass} ${posClasses[position]}`}
    >
      {/* Viền chữ Triện bậc thang ngoài */}
      <path
        d="M8 6V34H30V52H50V72H74"
        stroke="currentColor"
        strokeWidth="3.6"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
      {/* Đường viền mảnh song song bên trong */}
      <path
        d="M16 14V27H37V45H57V65H68"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="square"
        strokeLinejoin="miter"
        opacity="0.9"
      />
      {/* 3 ô vuông lồng góc truyền thống */}
      <rect x="8" y="42" width="14" height="12" stroke="currentColor" strokeWidth="3.2" />
      <rect x="8" y="58" width="14" height="14" stroke="currentColor" strokeWidth="3.2" />
      <rect x="29" y="58" width="14" height="14" stroke="currentColor" strokeWidth="3.2" />
      {/* Nét nối tâm giữa 3 ô */}
      <path
        d="M22 54H29V58M22 58H29"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="square"
      />
    </svg>
  );
}

/**
 * Cụm đèn lồng đôi & cành đào mảnh đặt dưới nút Gọi hỏi ở cột trái FAQ
 */
export function TetFaqLanternClusterSvg({ className = 'w-full max-w-[260px]' }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={`mt-7 p-4 rounded-[10px] bg-gradient-to-br from-[#8E1515] to-[#6B0F0F] border border-[#E5B84B]/55 text-[#FFF8E7] flex items-center gap-3.5 shadow-sm ${className}`}
    >
      <div className="flex items-start gap-1 shrink-0">
        <TetLanternMiniSvg className="w-8 h-12 tet-sway" />
        <TetLanternMiniSvg className="w-6 h-9 mt-2 tet-sway-delayed" />
      </div>
      <div className="min-w-0 leading-snug">
        <p className="m-0 text-[10.5px] uppercase tracking-[0.14em] font-bold text-[#F4CE6A]">
          ✦ Xuân Đinh Mùi 2027
        </p>
        <p className="m-0 mt-1 text-[12.5px] text-[#FFF3D6]/90">
          Cần tư vấn bảo quản giò lễ hoặc đặt gấp mâm cỗ Tết, cứ gọi thẳng bếp
          nhé!
        </p>
      </div>
    </div>
  );
}

/**
 * Họa tiết Đồng xu vàng & Hoa đào hồng tinh tế cho thanh Navigation màu đỏ Tết 2027
 */
export function TetHeaderDecorSvg() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Hoa văn đồng xu vàng chìm trải đều rất nhẹ */}
      <svg
        className="absolute inset-0 w-full h-full opacity-[0.14]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="tet-coin-pattern"
            width="64"
            height="64"
            patternUnits="userSpaceOnUse"
          >
            <circle cx="32" cy="32" r="14" stroke="#F4CE6A" strokeWidth="1.2" fill="none" />
            <rect x="27.5" y="27.5" width="9" height="9" stroke="#F4CE6A" strokeWidth="1" fill="none" />
            <circle cx="0" cy="0" r="14" stroke="#F4CE6A" strokeWidth="1.2" fill="none" />
            <circle cx="64" cy="0" r="14" stroke="#F4CE6A" strokeWidth="1.2" fill="none" />
            <circle cx="0" cy="64" r="14" stroke="#F4CE6A" strokeWidth="1.2" fill="none" />
            <circle cx="64" cy="64" r="14" stroke="#F4CE6A" strokeWidth="1.2" fill="none" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#tet-coin-pattern)" />
      </svg>

      {/* Cành hoa đào hồng & đồng xu góc trái */}
      <svg
        viewBox="0 0 180 78"
        fill="none"
        className="hidden sm:block absolute left-0 top-0 h-full w-auto opacity-85"
      >
        <path
          d="M0 12C28 18 52 14 78 28C96 38 114 34 134 42"
          stroke="#5A1A14"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M46 18C56 32 62 44 58 60" stroke="#5A1A14" strokeWidth="1.6" strokeLinecap="round" />
        {/* Hoa đào 5 cánh */}
        {[
          { x: 26, y: 18, s: 1 },
          { x: 64, y: 24, s: 0.9 },
          { x: 56, y: 48, s: 0.78 },
          { x: 102, y: 36, s: 0.82 },
        ].map((b, i) => (
          <g key={i} transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
            <circle cx="0" cy="-5.2" r="4" fill="#F6A5B8" />
            <circle cx="5" cy="-1.6" r="4" fill="#F6A5B8" />
            <circle cx="3.1" cy="4.2" r="4" fill="#F6A5B8" />
            <circle cx="-3.1" cy="4.2" r="4" fill="#F6A5B8" />
            <circle cx="-5" cy="-1.6" r="4" fill="#F6A5B8" />
            <circle cx="0" cy="0" r="2.1" fill="#F4CE6A" />
          </g>
        ))}
        {/* Đồng xu vàng treo nhỏ */}
        <g transform="translate(18 46)">
          <circle cx="0" cy="0" r="8.5" fill="#E5B84B" stroke="#FFF4D2" strokeWidth="1.1" />
          <rect x="-3" y="-3" width="6" height="6" fill="#8E1515" />
        </g>
      </svg>

      {/* Cành hoa đào hồng & đồng xu góc phải */}
      <svg
        viewBox="0 0 180 78"
        fill="none"
        className="hidden sm:block absolute right-0 top-0 h-full w-auto opacity-85"
      >
        <path
          d="M180 10C152 16 128 14 102 28C84 38 66 34 46 42"
          stroke="#5A1A14"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path d="M134 18C124 32 118 44 122 60" stroke="#5A1A14" strokeWidth="1.6" strokeLinecap="round" />
        {[
          { x: 154, y: 18, s: 1 },
          { x: 116, y: 24, s: 0.9 },
          { x: 124, y: 48, s: 0.78 },
          { x: 78, y: 36, s: 0.82 },
        ].map((b, i) => (
          <g key={i} transform={`translate(${b.x} ${b.y}) scale(${b.s})`}>
            <circle cx="0" cy="-5.2" r="4" fill="#F6A5B8" />
            <circle cx="5" cy="-1.6" r="4" fill="#F6A5B8" />
            <circle cx="3.1" cy="4.2" r="4" fill="#F6A5B8" />
            <circle cx="-3.1" cy="4.2" r="4" fill="#F6A5B8" />
            <circle cx="-5" cy="-1.6" r="4" fill="#F6A5B8" />
            <circle cx="0" cy="0" r="2.1" fill="#F4CE6A" />
          </g>
        ))}
        <g transform="translate(162 48)">
          <circle cx="0" cy="0" r="8.5" fill="#E5B84B" stroke="#FFF4D2" strokeWidth="1.1" />
          <rect x="-3" y="-3" width="6" height="6" fill="#8E1515" />
        </g>
      </svg>
    </div>
  );
}

/**
 * Hiệu ứng trang trí nền Tết 2027 (2 tràng pháo đỏ treo dưới Header + cánh hoa rơi nhẹ)
 */
export function Tet2027TopRibbon() {
  const { settings } = useSiteSettings();
  if (!settings.tetThemeEnabled) return null;

  return (
    <>
      {/* Tràng pháo đỏ 2 bên lề treo ngay dưới thanh Navigation đỏ */}
      <div
        aria-hidden="true"
        className="hidden xl:block fixed top-[74px] left-2 z-30 pointer-events-none tet-sway"
      >
        <FirecrackerStringSvg className="w-12 h-40 drop-shadow-md" />
      </div>
      <div
        aria-hidden="true"
        className="hidden xl:block fixed top-[74px] right-2 z-30 pointer-events-none tet-sway-delayed"
      >
        <FirecrackerStringSvg className="w-12 h-40 drop-shadow-md" />
      </div>

      {/* Cánh hoa mai & đào rơi rất nhẹ */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-20 pointer-events-none overflow-hidden"
      >
        {[
          { left: '8%', delay: '0s', dur: '13s', color: '#F5C542' },
          { left: '24%', delay: '3.5s', dur: '15s', color: '#F48FB1' },
          { left: '48%', delay: '1.8s', dur: '14s', color: '#F5C542' },
          { left: '72%', delay: '4.2s', dur: '16s', color: '#F48FB1' },
          { left: '89%', delay: '2.4s', dur: '12.5s', color: '#F5C542' },
        ].map((petal, idx) => (
          <span
            key={idx}
            className="tet-petal"
            style={{
              left: petal.left,
              animationDelay: petal.delay,
              animationDuration: petal.dur,
              backgroundColor: petal.color,
            }}
          />
        ))}
      </div>
    </>
  );
}

/**
 * Dải 4 ô đếm ngược riêng biệt (Ngày · Giờ · Phút · Giây) nằm ngay dưới Hero Banner,
 * thay thế dải 4 chỉ số cũ khi bật chủ đề Tết Đinh Mùi 2027
 */
export function Tet2027CountdownStrip() {
  const { settings } = useSiteSettings();
  const [countdown, setCountdown] = useState(() => computeTetCountdown());

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(computeTetCountdown());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  if (!settings.tetThemeEnabled) return null;

  const boxes = [
    { value: String(countdown.days).padStart(2, '0'), label: 'Ngày' },
    { value: String(countdown.hours).padStart(2, '0'), label: 'Giờ' },
    { value: String(countdown.minutes).padStart(2, '0'), label: 'Phút' },
    { value: String(countdown.seconds).padStart(2, '0'), label: 'Giây' },
  ];

  return (
    <section
      aria-label="Đếm ngược tới Giao Thừa Xuân Đinh Mùi 2027"
      className="bg-[#FDF7EC] border-b border-[#D4A024]/35 py-7 sm:py-9"
    >
      <div className="wrap">
        <div className="flex flex-col items-center text-center mb-5 sm:mb-6">
          <p className="m-0 inline-flex items-center gap-1.5 text-[11px] sm:text-[11.5px] uppercase tracking-[0.16em] font-semibold text-[#9E1B1B]">
            <Clock className="w-3.5 h-3.5 text-[#D4A024] shrink-0" />
            <span>
              {countdown.arrived
                ? 'CHÚC MỪNG NĂM MỚI · XUÂN ĐINH MÙI 2027'
                : 'ĐẾM NGƯỢC TỚI GIAO THỪA ĐINH MÙI 2027 · 06/02/2027'}
            </span>
          </p>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-5 max-w-3xl mx-auto">
          {boxes.map((box) => (
            <div
              key={box.label}
              className="rounded-[10px] bg-[#FFFDF8] border border-[#D4A024]/45 shadow-xs py-4 sm:py-5 px-3 text-center flex flex-col items-center justify-center"
            >
              <span className="price-num font-serif text-[32px] sm:text-[42px] leading-none font-semibold text-[#9E1B1B]">
                {box.value}
              </span>
              <span className="mt-2 text-[11.5px] sm:text-[12.5px] uppercase tracking-[0.14em] font-semibold text-[#6E563B]">
                {box.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/**
 * Khối Điểm nhấn Xuân Đinh Mùi 2027 — bố cục đối xứng trung tâm sang trọng + 3 Bao Lì Xì mở lời chúc
 */
export function Tet2027ShowcaseStrip() {
  const { settings } = useSiteSettings();
  const [openedWish, setOpenedWish] = useState<TetWishConfig | null>(null);

  if (!settings.tetThemeEnabled) return null;

  const wishes = settings.tetWishes;

  return (
    <section
      aria-label="Chào Xuân Đinh Mùi 2027"
      className="relative overflow-hidden bg-[radial-gradient(ellipse_at_top,_#9C1818_0%,_#760F0F_55%,_#5B0A0A_100%)] text-[#FFF8E7] border-y-2 border-[#E5B84B]/60"
    >
      {/* 4 họa tiết góc chữ Triện vàng đồng đối xứng */}
      <TetCornerOrnamentSvg position="tl" sizeClass="w-10 h-10 sm:w-14 sm:h-14" />
      <TetCornerOrnamentSvg position="tr" sizeClass="w-10 h-10 sm:w-14 sm:h-14" />
      <TetCornerOrnamentSvg position="bl" sizeClass="w-10 h-10 sm:w-14 sm:h-14" />
      <TetCornerOrnamentSvg position="br" sizeClass="w-10 h-10 sm:w-14 sm:h-14" />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-16 -left-16 w-64 h-64 rounded-full border border-[#F4CE6A]/15 tet-firework-pulse"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -right-16 w-72 h-72 rounded-full border border-[#F4CE6A]/15 tet-firework-pulse"
      />

      <div className="wrap relative z-10 py-12 sm:py-16 text-center">
        {/* Tiêu đề 2 dòng Serif: dòng 1 trắng kem, dòng 2 vàng đồng in nghiêng */}
        <h2 className="m-0 font-serif text-[30px] sm:text-[40px] md:text-[48px] leading-[1.16] tracking-[-0.01em] text-[#FFF9EC]">
          <span className="block font-bold">Mâm Cỗ Xuân Tròn Vị</span>
          <span className="block italic font-semibold text-[#F4CE6A] mt-0.5">
            Quà Biếu Đậm Tình
          </span>
        </h2>

        {/* Đoạn mô tả căn giữa gọn gàng */}
        <p className="mt-4 mb-7 max-w-[650px] mx-auto text-[14px] sm:text-[15px] leading-[1.68] text-[#FFF3D6]/88">
          Giò lụa gói lá chuối buộc lạt đỏ, chả bò tiêu hạt, nem tôm đất cuốn tươi
          cùng bánh chưng xanh — chuẩn bị nóng mới mỗi sáng cho mâm cỗ tất niên và
          hộp quà biếu Tết Đinh Mùi 2027.
        </p>

        {/* 2 nút hành động căn giữa */}
        <div className="flex flex-wrap items-center justify-center gap-3 mb-9">
          <a
            href="#thuc-don"
            className="btn-step h-11 px-6 rounded-[6px] bg-[#F4CE6A] hover:bg-[#FFE08A] text-[#6B0F0F] text-[13.5px] sm:text-[14px] font-bold no-underline inline-flex items-center gap-2 shadow-sm"
          >
            <span>Xem thực đơn Tết</span>
            <ArrowRight className="w-4 h-4 shrink-0" />
          </a>

          <a
            href="#pre-order"
            className="btn-step h-11 px-6 rounded-[6px] bg-[#5A0A0A]/70 hover:bg-[#470707] text-[#FFF8E7] border border-[#F4CE6A]/45 hover:border-[#F4CE6A] text-[13.5px] sm:text-[14px] font-semibold no-underline inline-flex items-center"
          >
            <span>Đặt cỗ · Hộp quà biếu</span>
          </a>
        </div>

        {/* Khung 3 Bao Lì Xì căn giữa đối xứng */}
        <div className="max-w-[540px] mx-auto px-5 py-6 sm:px-9 sm:py-7 rounded-[12px] bg-[#5A0A0A]/58 border border-[#F4CE6A]/32 shadow-lg space-y-5">
          <p className="m-0 text-[11.5px] sm:text-[12px] uppercase tracking-[0.16em] font-bold text-[#F4CE6A]">
            HÁI LỘC ĐẦU XUÂN · BẤM MỞ BAO LÌ XÌ
          </p>

          <div className="flex items-center justify-center gap-4 sm:gap-7">
            {[
              { label: 'Phúc', idx: 0 },
              { label: 'Lộc', idx: 1 },
              { label: 'Thọ', idx: 2 },
            ].map((env) => {
              const wish = wishes[env.idx] ?? wishes[0];
              return (
                <button
                  key={env.label}
                  type="button"
                  onClick={() => wish && setOpenedWish(wish)}
                  className="group bg-transparent border-0 p-1 cursor-pointer transition-transform duration-200 hover:-translate-y-2 focus-visible:outline-[#F4CE6A]"
                  aria-label={`Mở bao lì xì ${env.label}`}
                >
                  <LiXiEnvelopeSvg
                    label={env.label}
                    className="w-16 h-22 sm:w-[74px] sm:h-[102px] drop-shadow-md group-hover:drop-shadow-xl transition-all"
                  />
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {openedWish && (
              <motion.div
                key={openedWish.title}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="relative p-3.5 rounded-[8px] bg-[#FFF8E7] text-[#2B1814] text-left border border-[#E5B84B]"
              >
                <button
                  type="button"
                  onClick={() => setOpenedWish(null)}
                  aria-label="Đóng lời chúc"
                  className="absolute top-2.5 right-2.5 w-6 h-6 rounded-full bg-[#9E1B1B]/10 text-[#9E1B1B] border-0 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
                <span className="inline-block px-2 py-0.5 rounded-full bg-[#9E1B1B] text-[#F7D57E] text-[10px] font-bold uppercase tracking-wider">
                  {openedWish.tag}
                </span>
                <p className="m-0 mt-1 font-serif text-[14.5px] font-bold text-[#9E1B1B] pr-6">
                  {openedWish.title}
                </p>
                <p className="m-0 mt-0.5 text-[12.5px] leading-[1.55] text-[#4A2F28]">
                  {openedWish.body}
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </section>
  );
}
