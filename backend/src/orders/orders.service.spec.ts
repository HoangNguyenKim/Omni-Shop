import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { describe, expect, it, vi } from 'vitest';
import { Product } from '../products/entities/product.entity.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrderItem } from './entities/order-item.entity.js';
import { Order } from './entities/order.entity.js';
import { OrdersService } from './orders.service.js';

describe('OrdersService & CreateOrderDto', () => {
  it('validates CreateOrderDto properly and rejects invalid phone numbers', async () => {
    const invalidDto = plainToInstance(CreateOrderDto, {
      customerName: 'Nguyễn Văn A',
      customerPhone: '12345',
      shippingAddress: '125 Phố Huế, Hai Bà Trưng, Hà Nội',
      contactChannel: 'ZALO',
      items: [{ productId: 1, quantity: 2 }],
    });

    const errors = await validate(invalidDto);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.property === 'customerPhone')).toBe(true);
  });

  it('creates order inside transaction with non-guessable DH-YYYYMMDD-XX-ABC code and server-calculated totals', async () => {
    const mockProducts: Partial<Product>[] = [
      {
        id: 1,
        name: 'Giò lụa lá chuối Ước Lễ',
        weightOrUnit: 'Đòn 500g',
        price: 135000,
        isAvailable: true,
      },
      {
        id: 4,
        name: 'Nem tôm đất chưa rán (Cuốn sẵn)',
        weightOrUnit: 'Hộp 10 cuốn lớn',
        price: 125000,
        isAvailable: true,
      },
    ];

    const mockQueryBuilder = {
      setLock: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue({ orderCode: 'DH-20261127-03-K9F' }),
    };

    const mockManager = {
      find: vi.fn().mockResolvedValue(mockProducts),
      createQueryBuilder: vi.fn().mockReturnValue(mockQueryBuilder),
      create: vi.fn((_entity: unknown, data: Record<string, unknown>) => ({
        ...data,
      })),
      save: vi.fn((entity: unknown, payload: unknown) => {
        if (entity === Order) {
          return Promise.resolve({
            id: 42,
            ...(payload as Record<string, unknown>),
            createdAt: new Date('2026-11-27T10:00:00Z'),
          });
        }
        if (entity === OrderItem && Array.isArray(payload)) {
          return Promise.resolve(
            payload.map((item, idx) => ({ id: idx + 1, ...item })),
          );
        }
        return Promise.resolve(payload);
      }),
    };

    const mockDataSource = {
      transaction: vi.fn((cb: (m: typeof mockManager) => unknown) =>
        cb(mockManager),
      ),
    };

    const service = new OrdersService(mockDataSource as never);
    const result = await service.createOrder({
      customerName: 'Trần Minh Tâm',
      customerPhone: '0912345678',
      shippingAddress: '88 Láng Hạ, Đống Đa, Hà Nội',
      note: 'Giao trước 17h chiều',
      contactChannel: 'ZALO',
      items: [
        { productId: 1, quantity: 2 },
        { productId: 4, quantity: 1 },
      ],
    });

    expect(result.orderCode).toMatch(/^DH-\d{8}-04-[A-Z0-9]{3}$/);
    expect(result.totalAmount).toBe(135000 * 2 + 125000 * 1);
    expect(result.items).toHaveLength(2);
    expect(result.status).toBe('PENDING');
    expect(result.contactChannel).toBe('ZALO');
  });

  it('rejects automated bot submissions triggered via honeypot website field', async () => {
    const mockDataSource = {
      transaction: vi.fn(),
    };

    const service = new OrdersService(mockDataSource as never);
    await expect(
      service.createOrder({
        customerName: 'Bot Spam',
        customerPhone: '0912345678',
        shippingAddress: '12 Cầu Giấy, Hà Nội',
        website: 'https://evil-bot.example.com',
        contactChannel: 'ZALO',
        items: [{ productId: 1, quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(mockDataSource.transaction).not.toHaveBeenCalled();
  });

  it('rejects duplicate line items whose combined quantity exceeds 99 for a single dish', async () => {
    const mockManager = {
      find: vi.fn(),
    };
    const mockDataSource = {
      transaction: vi.fn((cb: (m: typeof mockManager) => unknown) =>
        cb(mockManager),
      ),
    };

    const service = new OrdersService(mockDataSource as never);
    await expect(
      service.createOrder({
        customerName: 'Phạm Quốc Bảo',
        customerPhone: '0912345678',
        shippingAddress: '18 Lý Thường Kiệt, Hà Nội',
        contactChannel: 'ZALO',
        items: [
          { productId: 1, quantity: 60 },
          { productId: 1, quantity: 45 },
        ],
      }),
    ).rejects.toThrow(BadRequestException);
    expect(mockManager.find).not.toHaveBeenCalled();
  });

  it('rejects order when a requested product is unavailable', async () => {
    const mockManager = {
      find: vi.fn().mockResolvedValue([
        {
          id: 1,
          name: 'Giò lụa lá chuối',
          weightOrUnit: '500g',
          price: 135000,
          isAvailable: false,
        },
      ]),
    };

    const mockDataSource = {
      transaction: vi.fn((cb: (m: typeof mockManager) => unknown) =>
        cb(mockManager),
      ),
    };

    const service = new OrdersService(mockDataSource as never);
    await expect(
      service.createOrder({
        customerName: 'Lê Thu Hà',
        customerPhone: '0987654321',
        shippingAddress: '12 Cầu Giấy, Hà Nội',
        contactChannel: 'FACEBOOK',
        items: [{ productId: 1, quantity: 1 }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('uses PostgreSQL transaction advisory lock (pg_advisory_xact_lock) when driver is postgres', async () => {
    const mockQueryBuilder = {
      setLock: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue(null),
    };

    const mockManager = {
      find: vi.fn().mockResolvedValue([
        {
          id: 1,
          name: 'Giò lụa lá chuối Ước Lễ',
          weightOrUnit: 'Đòn 500g',
          price: 135000,
          isAvailable: true,
        },
      ]),
      query: vi.fn().mockResolvedValue([{ pg_advisory_xact_lock: '' }]),
      createQueryBuilder: vi.fn().mockReturnValue(mockQueryBuilder),
      create: vi.fn((_entity: unknown, data: Record<string, unknown>) => ({
        ...data,
      })),
      save: vi.fn((entity: unknown, payload: unknown) => {
        if (entity === Order) {
          return Promise.resolve({
            id: 1,
            ...(payload as Record<string, unknown>),
            createdAt: new Date('2026-12-27T06:00:00Z'),
          });
        }
        if (entity === OrderItem && Array.isArray(payload)) {
          return Promise.resolve(
            payload.map((item, idx) => ({ id: idx + 1, ...item })),
          );
        }
        return Promise.resolve(payload);
      }),
    };

    const mockPgDataSource = {
      options: { type: 'postgres' },
      transaction: vi.fn((cb: (m: typeof mockManager) => unknown) =>
        cb(mockManager),
      ),
    };

    const service = new OrdersService(mockPgDataSource as never);
    const created = await service.createOrder({
      customerName: 'Nguyễn Hoàng Nam',
      customerPhone: '0912345678',
      shippingAddress: '45 Trần Hưng Đạo, Hà Nội',
      contactChannel: 'ZALO',
      items: [{ productId: 1, quantity: 2 }],
    });

    expect(mockManager.query).toHaveBeenCalledWith(
      'SELECT pg_advisory_xact_lock(hashtext($1))',
      [expect.stringMatching(/^DH-\d{8}-$/)],
    );
    expect(mockQueryBuilder.setLock).not.toHaveBeenCalled();
    expect(created.orderCode).toMatch(/^DH-\d{8}-01-[A-Z0-9]{3}$/);
  });
});
