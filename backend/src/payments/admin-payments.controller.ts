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
  extractAdminActor,
} from '../admin/guards/admin-auth.guard.js';
import { HandleUnmatchedTransactionDto } from '../orders/dto/admin-order.dto.js';
import { PaymentsService } from './payments.service.js';

@Controller('admin/payments')
@UseGuards(AdminAuthGuard)
export class AdminPaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('unmatched')
  listUnmatched(
    @Query('handled') handled?: 'all' | 'true' | 'false',
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.paymentsService.listUnmatchedTransactions({
      handled: handled ?? 'all',
      page: page ? Number.parseInt(page, 10) : 1,
      limit: limit ? Number.parseInt(limit, 10) : 20,
    });
  }

  @Patch('unmatched/:id/handle')
  handleUnmatched(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: HandleUnmatchedTransactionDto,
    @Req() req: AuthenticatedAdminRequest,
  ) {
    return this.paymentsService.markUnmatchedHandled(
      id,
      dto.handledNote,
      extractAdminActor(req),
    );
  }
}
