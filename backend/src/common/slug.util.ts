import { BadRequestException } from '@nestjs/common';

export function slugifyVietnamese(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 140);
}

export function assertSafeMediaUrl(
  url: string | null | undefined,
  fieldLabel = 'Đường dẫn hình ảnh',
): void {
  if (!url) return;
  const trimmed = url.trim();
  if (!trimmed) return;

  const lower = trimmed.toLowerCase();
  if (
    lower.startsWith('javascript:') ||
    lower.startsWith('vbscript:') ||
    lower.startsWith('data:text/') ||
    lower.startsWith('data:image/svg')
  ) {
    throw new BadRequestException(`${fieldLabel} chứa giao thức không an toàn.`);
  }
}
