import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { SubscriptionPaymentService } from './subscription-payment.service';
import { DiscountCodeService } from './discount-code.service';
import { SubscriptionPaymentController } from './subscription-payment.controller';
import { SubscriptionInvoiceController } from './subscription-invoice.controller';
import { SubscriptionInvoiceService } from './subscription-invoice.service';
import { SubscriptionInvoicePdfService } from './subscription-invoice-pdf.service';
import { SubscriptionLifecycleService } from './subscription-lifecycle.service';
import { SubscriptionLifecycleCron } from './subscription-lifecycle.cron';
import { RefreshTokenCron } from './refresh-token.cron';
import { AuditLogCron } from '../audit-log/audit-log.cron';
import { PrismaModule } from '../../shared/prisma/prisma.module';
import { UploadsModule } from '../uploads/uploads.module';

@Module({
  imports: [PrismaModule, ScheduleModule.forRoot(), UploadsModule],
  controllers: [SubscriptionPaymentController, SubscriptionInvoiceController],
  providers: [
    SubscriptionPaymentService,
    DiscountCodeService,
    SubscriptionInvoiceService,
    SubscriptionInvoicePdfService,
    SubscriptionLifecycleService,
    SubscriptionLifecycleCron,
    RefreshTokenCron,
    AuditLogCron,
  ],
  exports: [SubscriptionLifecycleService, DiscountCodeService],
})
export class SubscriptionsModule {}
