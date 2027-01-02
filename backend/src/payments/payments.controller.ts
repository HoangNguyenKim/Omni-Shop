import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  Post,
} from '@nestjs/common';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import {
  PaymentsService,
  type SePayWebhookPayload,
} from './payments.service.js';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  /**
   * Trang thanh toán khách kiểm tra trạng thái QR/đơn (polling <= 3s — PAY-10).
   */
  @Get('orders/:orderCode')
  @Throttle({ default: { ttl: 60000, limit: 60 } })
  getOrderPaymentStatus(@Param('orderCode') orderCode: string) {
    return this.paymentsService.getPublicPaymentStatus(orderCode);
  }

  /**
   * Khách bấm "Lấy mã QR mới" khi đơn quá hạn thanh toán (PAY-17..22, CONC-09).
   */
  @Post('orders/:orderCode/reload-qr')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { ttl: 60000, limit: 10 } })
  reloadOrderQr(@Param('orderCode') orderCode: string) {
    return this.paymentsService.reloadQr(orderCode);
  }

  /**
   * Webhook công khai cho SePay / cổng thanh toán ngân hàng (PAY-04..09).
   * Bỏ qua Global ValidationPipe whitelist vì payload cổng ngân hàng có nhiều trường mở rộng.
   */
  @Post('webhook/sepay')
  @HttpCode(HttpStatus.OK)
  @SkipThrottle()
  handleSePayWebhook(
    @Body() payload: Record<string, unknown>,
    @Headers('authorization') authHeader?: string,
    @Headers('x-api-key') apiKeyHeader?: string,
  ) {
    return this.paymentsService.handleSePayWebhook(
      payload as SePayWebhookPayload,
      authHeader,
      apiKeyHeader,
    );
  }
}
