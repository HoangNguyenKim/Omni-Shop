import type { OrderResponse } from '../types/shop';

export function formatVND(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}₫`;
}

export type TemplateVariableGroup = 'order' | 'price' | 'customer' | 'preorder';

export interface TemplateVariableMeta {
  key: string;
  token: string;
  label: string;
  shortLabel: string;
  description: string;
  group: TemplateVariableGroup;
}

export const ORDER_TEMPLATE_VARIABLES: TemplateVariableMeta[] = [
  {
    key: 'ten_quan',
    token: '{ten_quan}',
    label: 'Tên quán',
    shortLabel: 'Đơn · Tên quán',
    description: 'Tự điền tên thương hiệu đang cấu hình (VD: LENA LE)',
    group: 'order',
  },
  {
    key: 'danh_sach_mon',
    token: '{danh_sach_mon}',
    label: 'Danh sách món & SL',
    shortLabel: 'Đơn · Danh sách món',
    description: 'Tự liệt kê từng món khách chọn, số lượng và thành tiền',
    group: 'order',
  },
  {
    key: 'so_luong_mon',
    token: '{so_luong_mon}',
    label: 'Tổng số món',
    shortLabel: 'Đơn · Tổng SL món',
    description: 'Tổng số lượng phần/đòn khách đặt trong giỏ',
    group: 'order',
  },
  {
    key: 'tong_tien',
    token: '{tong_tien}',
    label: 'Tổng tiền tạm tính',
    shortLabel: 'Giá · Tổng tiền',
    description: 'Tự tính tổng tiền định dạng VNĐ (VD: 270.000₫)',
    group: 'price',
  },
  {
    key: 'ten_khach',
    token: '{ten_khach}',
    label: 'Tên khách hàng',
    shortLabel: 'Khách · Họ tên',
    description: 'Họ tên người nhận do khách nhập',
    group: 'customer',
  },
  {
    key: 'so_dien_thoai',
    token: '{so_dien_thoai}',
    label: 'SĐT khách',
    shortLabel: 'Khách · Số ĐT',
    description: 'Số điện thoại liên hệ của khách',
    group: 'customer',
  },
  {
    key: 'dia_chi',
    token: '{dia_chi}',
    label: 'Địa chỉ nhận',
    shortLabel: 'Khách · Địa chỉ',
    description: 'Địa chỉ giao hàng hoặc nhận tại bếp',
    group: 'customer',
  },
  {
    key: 'ghi_chu',
    token: '{ghi_chu}',
    label: 'Ghi chú & giao nhận',
    shortLabel: 'Khách · Ghi chú',
    description: 'Hình thức nhận, khung giờ mẻ, thanh toán & ghi chú thêm',
    group: 'customer',
  },
];

export const PREORDER_TEMPLATE_VARIABLES: TemplateVariableMeta[] = [
  {
    key: 'ten_quan',
    token: '{ten_quan}',
    label: 'Tên quán',
    shortLabel: 'Đơn · Tên quán',
    description: 'Tự điền tên thương hiệu đang cấu hình',
    group: 'order',
  },
  {
    key: 'ten_khach',
    token: '{ten_khach}',
    label: 'Tên khách hàng',
    shortLabel: 'Khách · Họ tên',
    description: 'Họ tên người gửi yêu cầu đặt trước',
    group: 'customer',
  },
  {
    key: 'so_dien_thoai',
    token: '{so_dien_thoai}',
    label: 'SĐT khách',
    shortLabel: 'Khách · Số ĐT',
    description: 'Số điện thoại để bếp gọi báo giá & chốt lịch',
    group: 'customer',
  },
  {
    key: 'loai_yeu_cau',
    token: '{loai_yeu_cau}',
    label: 'Loại đơn đã chọn',
    shortLabel: 'Yêu cầu · Loại đơn',
    description: 'Mục khách chọn trong danh sách Loại đơn',
    group: 'preorder',
  },
  {
    key: 'noi_dung_yeu_cau',
    token: '{noi_dung_yeu_cau}',
    label: 'Nội dung cần chuẩn bị',
    shortLabel: 'Yêu cầu · Nội dung',
    description: 'Chi tiết ngày giờ, số lượng hoặc yêu cầu riêng khách ghi',
    group: 'preorder',
  },
];

export const DEFAULT_ORDER_MESSAGE_TEMPLATE = [
  'THÔNG TIN ĐẶT MÓN — {ten_quan}',
  '────────────────────────',
  'Chi tiết món đặt ({so_luong_mon} món):',
  '{danh_sach_mon}',
  '────────────────────────',
  'TỔNG TẠM TÍNH: {tong_tien}',
  '(Chưa gồm phí giao nội thành nếu có)',
  '────────────────────────',
  'Người nhận: {ten_khach}',
  'Số điện thoại: {so_dien_thoai}',
  'Địa chỉ nhận: {dia_chi}',
  'Ghi chú bếp: {ghi_chu}',
  '────────────────────────',
  'Nhờ bếp kiểm tra và xác nhận đơn giúp mình nhé.',
].join('\n');

export const DEFAULT_PREORDER_MESSAGE_TEMPLATE = [
  'YÊU CẦU ĐẶT TRƯỚC — {ten_quan}',
  '────────────────────────',
  'Khách hàng: {ten_khach}',
  'Số điện thoại: {so_dien_thoai}',
  'Loại yêu cầu: {loai_yeu_cau}',
  'Nội dung chi tiết: {noi_dung_yeu_cau}',
  '────────────────────────',
  'Nhờ bếp kiểm tra lịch mẻ và phản hồi giúp mình nhé.',
].join('\n');

export function renderMessageTemplate(
  template: string,
  values: Record<string, string>,
): string {
  return template.replace(/\{([a-z0-9_]+)\}/gi, (match, key: string) => {
    const normalizedKey = key.toLowerCase();
    return normalizedKey in values ? values[normalizedKey] : match;
  });
}

export function buildOrderClipboardText(
  order: OrderResponse,
  brandName: string,
  customTemplate?: string,
): string {
  const itemLines = order.items.map(
    (item, index) =>
      `${index + 1}. ${item.productName} × ${item.quantity} = ${formatVND(item.subTotal)}`,
  );
  const totalQuantity = order.items.reduce((sum, item) => sum + item.quantity, 0);

  const template =
    typeof customTemplate === 'string' && customTemplate.trim().length > 0
      ? customTemplate
      : DEFAULT_ORDER_MESSAGE_TEMPLATE;

  return renderMessageTemplate(template, {
    ten_quan: brandName.toUpperCase(),
    danh_sach_mon: itemLines.join('\n'),
    so_luong_mon: String(totalQuantity),
    tong_tien: formatVND(order.totalAmount),
    ten_khach: order.customerName,
    so_dien_thoai: order.customerPhone,
    dia_chi: order.shippingAddress,
    ghi_chu: order.note?.trim() || 'Không có',
  });
}

export interface PreOrderClipboardPayload {
  fullName: string;
  phone: string;
  orderType: string;
  content: string;
}

export function buildPreOrderClipboardText(
  payload: PreOrderClipboardPayload,
  brandName: string,
  customTemplate?: string,
): string {
  const template =
    typeof customTemplate === 'string' && customTemplate.trim().length > 0
      ? customTemplate
      : DEFAULT_PREORDER_MESSAGE_TEMPLATE;

  return renderMessageTemplate(template, {
    ten_quan: brandName.toUpperCase(),
    ten_khach: payload.fullName.trim(),
    so_dien_thoai: payload.phone.trim(),
    loai_yeu_cau: payload.orderType.trim(),
    noi_dung_yeu_cau:
      payload.content.trim() || 'Nhờ bếp tư vấn định lượng phù hợp',
  });
}
