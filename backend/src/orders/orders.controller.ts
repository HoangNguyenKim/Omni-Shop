import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import {
  AdminAuthGuard,
  extractRequestIp,
} from '../admin/guards/admin-auth.guard.js';
import { LookupOrderDto } from './dto/admin-order.dto.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { HANOI_DISTRICTS, HANOI_PROVINCE_NAME } from './hanoi-locations.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get('hanoi-locations')
  getHanoiLocations() {
    return {
      province: HANOI_PROVINCE_NAME,
      districts: HANOI_DISTRICTS,
    };
  }

  @Post()
  @Throttle({ default: { ttl: 3600000, limit: 15 } })
  async create(
    @Body() createOrderDto: CreateOrderDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.ordersService.createOrder(createOrderDto, {
      ip: extractRequestIp(req),
      userAgent:
        typeof req.headers['user-agent'] === 'string'
          ? req.headers['user-agent']
          : null,
    });
    res.status(result.reused ? HttpStatus.OK : HttpStatus.CREATED);
    return result;
  }

  /**
   * Tra cứu đơn hàng công khai bằng mã đơn + SĐT (LOOK-01..05, EDGE-70..71).
   */
  @Post('lookup')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 600000, limit: 20 } })
  lookup(@Body() dto: LookupOrderDto) {
    return this.ordersService.lookupPublicOrder(dto);
  }

  @Get(':orderCode')
  @UseGuards(AdminAuthGuard)
  findByCode(@Param('orderCode') orderCode: string) {
    return this.ordersService.findByOrderCode(orderCode);
  }
}
