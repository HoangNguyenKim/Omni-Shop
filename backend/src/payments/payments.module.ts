import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SettingsModule } from '../settings/settings.module.js';
import { AdminPaymentsController } from './admin-payments.controller.js';
import { PaymentCode } from './entities/payment-code.entity.js';
import { PaymentTransaction } from './entities/payment-transaction.entity.js';
import { OrderExpiryJob } from './order-expiry.job.js';
import { PaymentsController } from './payments.controller.js';
import { PaymentsService } from './payments.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentCode, PaymentTransaction]),
    SettingsModule,
  ],
  controllers: [PaymentsController, AdminPaymentsController],
  providers: [PaymentsService, OrderExpiryJob],
  exports: [PaymentsService],
})
export class PaymentsModule {}
