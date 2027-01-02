import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it, vi } from 'vitest';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { isValidHanoiProvince, resolveHanoiDistrictAndWard } from './hanoi-locations.js';
import { OrdersService } from './orders.service.js';

describe('OrdersService DTO & Hanoi Validation', () => {
  it('validates CreateOrderDto strictly and rejects missing deliveryDate or invalid quantity', async () => {
    const invalidDto = plainToInstance(CreateOrderDto, {
      customerName: 'A',
      customerPhone: '0912345678',
      district: 'Quận Hà Đông',
      ward: 'Phường Văn Quán',
      addressDetail: '123',
      deliveryDate: 'invalid-date',
      items: [{ productId: 1, quantity: 100 }],
    });

    const errors = await validate(invalidDto);
    const props = errors.map((e) => e.property);
    expect(props).toContain('customerName');
    expect(props).toContain('addressDetail');
    expect(props).toContain('deliveryDate');
    expect(props).toContain('items');
  });

  it('validates Hanoi province, districts and wards accurately (ORD-03)', () => {
    expect(isValidHanoiProvince('Hà Nội')).toBe(true);
    expect(isValidHanoiProvince('Đà Nẵng')).toBe(false);
    expect(
      resolveHanoiDistrictAndWard('Quận Hà Đông', 'Phường Văn Quán'),
    ).toEqual({
      district: 'Quận Hà Đông',
      ward: 'Phường Văn Quán',
    });
    expect(
      resolveHanoiDistrictAndWard('Quận 1', 'Phường Bến Nghé'),
    ).toBeNull();
  });

  it('rejects automated bot submissions triggered via honeypot website field', async () => {
    const mockDataSource = { transaction: vi.fn() };
    const service = new OrdersService(mockDataSource as never);

    await expect(
      service.createOrder({
        customerName: 'Bot Spam',
        customerPhone: '0912345678',
        district: 'Quận Cầu Giấy',
        ward: 'Phường Dịch Vọng',
        addressDetail: '12 Xuân Thủy',
        deliveryDate: '2027-01-12',
        website: 'https://evil-bot.example.com',
        items: [{ productId: 1, quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockDataSource.transaction).not.toHaveBeenCalled();
  });

  it('rejects duplicate identical line items whose combined quantity exceeds 99', async () => {
    const mockDataSource = { transaction: vi.fn() };
    const service = new OrdersService(mockDataSource as never);

    await expect(
      service.createOrder(
        {
          customerName: 'Phạm Quốc Bảo',
          customerPhone: '0912345678',
          district: 'Quận Hoàn Kiếm',
          ward: 'Phường Hàng Bài',
          addressDetail: '18 Lý Thường Kiệt',
          deliveryDate: '2027-01-12',
          items: [
            { productId: 1, quantity: 60 },
            { productId: 1, quantity: 45 },
          ],
        },
        {},
        new Date('2027-01-10T03:00:00.000Z'),
      ),
    ).rejects.toThrow(BadRequestException);
    expect(mockDataSource.transaction).not.toHaveBeenCalled();
  });
});
