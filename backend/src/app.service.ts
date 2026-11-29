import { Injectable } from '@nestjs/common';

@Injectable()
export class AppService {
  getInfo() {
    return {
      service: 'OmniShop Specialty Culinary API',
      status: 'ok',
      endpoints: [
        'GET /api/categories',
        'GET /api/products?categoryId=...',
        'GET /api/settings',
        'POST /api/orders',
        'GET /api/health',
      ],
    };
  }
}
