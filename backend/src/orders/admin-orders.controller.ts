import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AdminAuthGuard,
  type AuthenticatedAdminRequest,
  SkipIdleTouch,
  extractAdminActor,
} from '../admin/guards/admin-auth.guard.js';
import {
  CompleteRefundDto,
  NoShowOrderDto,
  OutOfStockOrderDto,
  SimpleOrderNoteDto,
  UpdateRefundInfoDto,
} from './dto/admin-order.dto.js';
import { OrdersService } from './orders.service.js';

/**
 * API Quản lý đơn hàng Admin (ADM-01..11, OOS-01..12, SHIP-05..06).
 * Tuyệt đối không có API "Xác nhận thanh toán thủ công" (PAY-11) hay sửa địa chỉ/ngày giao (SHIP-03).
 */
@Controller('admin/orders')
@UseGuards(AdminAuthGuard)
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  listOrders(
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('deliveryDate') deliveryDate?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ordersService.listAdminOrders({
      status,
      q,
      deliveryDate,
      from,
      to,
      page: page ? Number.parseInt(page, 10) : 1,
      limit: limit ? Number.parseInt(limit, 10) : 20,
    });
  }

  /**
   * Polling ngầm cho chuông âm thanh đơn PAID mới (ADM-07) — dùng @SkipIdleTouch() để giữ chuẩn idle timeout 30 phút.
   */
  @Get('paid-feed')
  @SkipIdleTouch()
  getPaidFeed(@Query('since') since?: string) {
    return this.ordersService.getAdminPaidFeed(since);
  }

  @Get(':id')
  getOrderDetail(@Param('id', ParseIntPipe) id: number) {
    return this.ordersService.getAdminOrderDetail(id);
  }

  @Patch(':id/ship')
  markShipped(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SimpleOrderNoteDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    return this.ordersService.markShipped(id, dto?.note, extractAdminActor(req));
  }

  @Patch(':id/complete')
  markCompleted(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: SimpleOrderNoteDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    return this.ordersService.markCompleted(
      id,
      dto?.note,
      extractAdminActor(req),
    );
  }

  @Patch(':id/out-of-stock')
  markOutOfStock(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: OutOfStockOrderDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    return this.ordersService.markOutOfStock(id, dto, extractAdminActor(req));
  }

  @Patch(':id/refund-info')
  updateRefundInfo(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateRefundInfoDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    return this.ordersService.updateRefundInfo(id, dto, extractAdminActor(req));
  }

  @Patch(':id/refund-complete')
  markRefundCompleted(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: CompleteRefundDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    return this.ordersService.markRefundCompleted(
      id,
      dto,
      extractAdminActor(req),
    );
  }

  @Patch(':id/no-show')
  markNoShow(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: NoShowOrderDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    return this.ordersService.markNoShow(id, dto, extractAdminActor(req));
  }
}
