import { describe, expect, it, vi } from 'vitest';
import { CategoriesService } from './categories/categories.service.js';
import { ProductsService } from './products/products.service.js';

describe('CategoriesService & ProductsService', () => {
  it('returns categories ordered by displayOrder ASC', async () => {
    const mockRepo = {
      find: vi.fn().mockResolvedValue([
        { id: 1, name: 'Giò Chả Gia Truyền', slug: 'gio-cha', displayOrder: 1 },
        { id: 2, name: 'Nem Tôm & Nem Chưa Rán', slug: 'nem-tom', displayOrder: 2 },
      ]),
    };
    const service = new CategoriesService(mockRepo as never);
    const list = await service.findAll();
    expect(list).toHaveLength(2);
    expect(mockRepo.find).toHaveBeenCalledWith({
      order: { displayOrder: 'ASC', id: 'ASC' },
    });
  });

  it('returns all products ordered by isAvailable DESC, isFeatured DESC, id ASC and filters by categoryId', async () => {
    const qb = {
      leftJoinAndSelect: vi.fn().mockReturnThis(),
      orderBy: vi.fn().mockReturnThis(),
      addOrderBy: vi.fn().mockReturnThis(),
      andWhere: vi.fn().mockReturnThis(),
      getMany: vi.fn().mockResolvedValue([
        { id: 4, name: 'Nem tôm đất chưa rán', isAvailable: true },
        { id: 5, name: 'Chả ram tôm đất', isAvailable: false },
      ]),
    };
    const mockRepo = {
      createQueryBuilder: vi.fn().mockReturnValue(qb),
    };

    const service = new ProductsService(mockRepo as never);
    const items = await service.findAll(2);
    expect(items).toHaveLength(2);
    expect(qb.orderBy).toHaveBeenCalledWith('product.isAvailable', 'DESC');
    expect(qb.addOrderBy).toHaveBeenCalledWith('product.isFeatured', 'DESC');
    expect(qb.addOrderBy).toHaveBeenCalledWith('product.id', 'ASC');
    expect(qb.andWhere).toHaveBeenCalledWith(
      'product.categoryId = :categoryId',
      { categoryId: 2 },
    );
  });
});
