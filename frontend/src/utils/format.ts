import type { OrderResponse } from '../types/shop';

export function formatVND(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}₫`;
}

export function buildOrderClipboardText(
  order: OrderResponse,
  brandName: string,
): string {
  const lines: string[] = [
    `THÔNG TIN ĐẶT MÓN — ${brandName.toUpperCase()}`,
    `────────────────────────`,
    `Chi tiết món đặt:`,
  ];

  order.items.forEach((item, index) => {
    lines.push(
      `${index + 1}. ${item.productName} × ${item.quantity} = ${formatVND(item.subTotal)}`,
    );
  });

  lines.push(
    `────────────────────────`,
    `TỔNG TẠM TÍNH: ${formatVND(order.totalAmount)}`,
    `(Chưa gồm phí giao nội thành nếu có)`,
    `────────────────────────`,
    `Người nhận: ${order.customerName}`,
    `Số điện thoại: ${order.customerPhone}`,
    `Địa chỉ nhận: ${order.shippingAddress}`,
  );

  if (order.note) {
    lines.push(`Ghi chú bếp: ${order.note}`);
  }

  lines.push(
    `────────────────────────`,
    `Nhờ bếp kiểm tra và xác nhận đơn giúp mình nhé.`,
  );

  return lines.join('\n');
}
