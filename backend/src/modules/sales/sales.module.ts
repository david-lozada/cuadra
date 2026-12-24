import { Module } from '@nestjs/common';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';
import { PublicReceiptsController } from './public-receipts.controller';
import { PublicReceiptsService } from './public-receipts.service';
import { AuditLogModule } from '../audit-log/audit-log.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { StocksModule } from '../stocks/stocks.module';

@Module({
  imports: [AuditLogModule, DashboardModule, StocksModule],
  controllers: [SalesController, PublicReceiptsController],
  providers: [SalesService, PublicReceiptsService],
  exports: [SalesService],
})
export class SalesModule {}
