export const ADMIN_INPUT_CLASS =
  'w-full min-w-0 h-11 px-3.5 rounded-[8px] border border-[#222423]/14 bg-[#FAF9F6] hover:border-[#222423]/28 focus:bg-[#FFFFFF] text-[#222423] text-[16px] sm:text-[14px] placeholder:text-[#6E716D]/75 focus:border-[#283E30] focus:ring-3 focus:ring-[#283E30]/12 focus:outline-none transition-all';

export const ADMIN_TEXTAREA_CLASS =
  'w-full min-w-0 px-3.5 py-2.5 rounded-[8px] border border-[#222423]/14 bg-[#FAF9F6] hover:border-[#222423]/28 focus:bg-[#FFFFFF] text-[#222423] text-[16px] sm:text-[14px] leading-[1.6] placeholder:text-[#6E716D]/75 focus:border-[#283E30] focus:ring-3 focus:ring-[#283E30]/12 focus:outline-none transition-all resize-y';

export const ADMIN_LABEL_CLASS =
  'block text-[12.5px] font-semibold tracking-[0.01em] text-[#222423]/90 mb-1.5';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const MAX_RAW_PICK_BYTES = 25 * 1024 * 1024; // Cho phép chọn ảnh gốc chụp từ điện thoại tới 25MB trước khi tự nén
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export function slugifyVietnamese(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_MIME_TYPES.has(file.type) || !ALLOWED_EXTENSIONS.test(file.name)) {
    return 'Chỉ chấp nhận tệp ảnh định dạng JPG, PNG hoặc WebP.';
  }
  if (file.size > MAX_RAW_PICK_BYTES) {
    return 'Ảnh gốc quá lớn (> 25MB). Vui lòng chọn ảnh khác nhẹ hơn.';
  }
  return null;
}

export interface ResizeImageOptions {
  targetWidth: number;
  targetHeight: number;
  mode: 'cover' | 'contain';
  preserveAlpha?: boolean;
}

/**
 * Tự động căn khung (cover hoặc contain) và nén nhẹ ảnh ngay trên trình duyệt
 * để chủ quán chụp ảnh bằng điện thoại không cần biết chỉnh sửa hay giảm dung lượng ảnh.
 */
export async function prepareAndResizeImage(
  file: File,
  options: ResizeImageOptions,
): Promise<File> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    return file;
  }

  return new Promise<File>((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      try {
        const { targetWidth, targetHeight, mode, preserveAlpha } = options;
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(file);
          return;
        }

        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';

        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) {
          resolve(file);
          return;
        }

        if (mode === 'cover') {
          const scale = Math.max(targetWidth / srcW, targetHeight / srcH);
          const drawW = srcW * scale;
          const drawH = srcH * scale;
          const offsetX = (targetWidth - drawW) / 2;
          const offsetY = (targetHeight - drawH) / 2;
          ctx.fillStyle = '#F7F5F0';
          ctx.fillRect(0, 0, targetWidth, targetHeight);
          ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        } else {
          // contain (dùng cho Logo vuông 1:1)
          if (!preserveAlpha) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, targetWidth, targetHeight);
          } else {
            ctx.clearRect(0, 0, targetWidth, targetHeight);
          }
          const scale = Math.min(targetWidth / srcW, targetHeight / srcH);
          const drawW = srcW * scale;
          const drawH = srcH * scale;
          const offsetX = (targetWidth - drawW) / 2;
          const offsetY = (targetHeight - drawH) / 2;
          ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        }

        const outputMime =
          preserveAlpha && file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        const outputExt = outputMime === 'image/png' ? '.png' : '.jpg';
        const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';

        canvas.toBlob(
          (blob) => {
            if (!blob || blob.size > MAX_UPLOAD_BYTES) {
              resolve(file);
              return;
            }
            const resizedFile = new File([blob], `${baseName}${outputExt}`, {
              type: outputMime,
              lastModified: Date.now(),
            });
            resolve(resizedFile);
          },
          outputMime,
          0.88,
        );
      } catch {
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

/**
 * Định dạng chuỗi số thành dạng có dấu chấm phân cách hàng nghìn (VD: "135000" -> "135.000")
 */
export function formatPriceDigits(raw: string | number): string {
  const digits = String(raw).replace(/[^\d]/g, '').replace(/^0+/, '');
  if (!digits) return '';
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function parsePriceDigits(raw: string | number): number {
  const digits = String(raw).replace(/[^\d]/g, '');
  if (!digits) return 0;
  return Number(digits) || 0;
}

const DIGITS_VI = [
  'không',
  'một',
  'hai',
  'ba',
  'bốn',
  'năm',
  'sáu',
  'bảy',
  'tám',
  'chín',
];

function readThreeDigits(num: number, fullHundred: boolean): string {
  const hundred = Math.floor(num / 100);
  const ten = Math.floor((num % 100) / 10);
  const unit = num % 10;
  const parts: string[] = [];

  if (hundred > 0 || fullHundred) {
    parts.push(`${DIGITS_VI[hundred]} trăm`);
  }

  if (ten > 1) {
    parts.push(`${DIGITS_VI[ten]} mươi`);
    if (unit === 1) parts.push('mốt');
    else if (unit === 4) parts.push('tư');
    else if (unit === 5) parts.push('lăm');
    else if (unit > 0) parts.push(DIGITS_VI[unit]);
  } else if (ten === 1) {
    parts.push('mười');
    if (unit === 5) parts.push('lăm');
    else if (unit > 0) parts.push(DIGITS_VI[unit]);
  } else if (ten === 0 && unit > 0) {
    if (parts.length > 0) parts.push('lẻ');
    parts.push(DIGITS_VI[unit]);
  }

  return parts.join(' ');
}

/**
 * Đọc số tiền VNĐ thành chữ tiếng Việt để chủ quán kiểm tra không bao giờ gõ thừa/thiếu số 0.
 */
export function readVietnameseCurrency(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  if (amount < 1000) return 'Chưa đủ 1.000 đồng (kiểm tra lại số 0)';

  const millions = Math.floor(amount / 1_000_000);
  const thousands = Math.floor((amount % 1_000_000) / 1_000);
  const remainder = amount % 1_000;

  const segments: string[] = [];
  if (millions > 0) {
    segments.push(`${readThreeDigits(millions, false)} triệu`);
  }
  if (thousands > 0) {
    segments.push(`${readThreeDigits(thousands, millions > 0)} nghìn`);
  }
  if (remainder > 0) {
    segments.push(readThreeDigits(remainder, millions > 0 || thousands > 0));
  }

  const text = `${segments.join(' ')} đồng`.trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Tự động tách lấy ID hoặc Username trang Facebook khi chủ quán dán nguyên đường link dài.
 */
export function extractFacebookIdentifier(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  try {
    if (trimmed.includes('facebook.com') || trimmed.includes('fb.com') || trimmed.includes('m.me')) {
      const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
      const url = new URL(withProto);
      const idParam = url.searchParams.get('id');
      if (idParam) return idParam.trim();

      const segments = url.pathname
        .split('/')
        .map((s) => s.trim())
        .filter(
          (s) =>
            s.length > 0 &&
            s !== 'p' &&
            s !== 'pages' &&
            s !== 'profile.php' &&
            s !== 'messages' &&
            s !== 't',
        );

      if (segments.length > 0) {
        return segments[segments.length - 1];
      }
    }
  } catch {
    // Nếu không phải URL hợp lệ thì giữ nguyên chuỗi đã cắt khoảng trắng
  }

  return trimmed.replace(/^@+/, '').replace(/\/+$/, '');
}

/**
 * Tạo đường dẫn mở khung chat Messenger tương thích cả Username lẫn ID dạng số (VD: 615...).
 * - ID toàn chữ số: dùng `https://www.facebook.com/messages/t/<id>` (vì `m.me/<id>` thường lỗi với tài khoản/trang mới dạng 615...).
 * - Username chữ: dùng `https://m.me/<username>`.
 */
export function buildFacebookMessengerUrl(input: string): string {
  const id = extractFacebookIdentifier(input);
  if (!id) return 'https://www.facebook.com/messages';
  if (/^\d+$/.test(id)) {
    return `https://www.facebook.com/messages/t/${id}`;
  }
  return `https://m.me/${id}`;
}
