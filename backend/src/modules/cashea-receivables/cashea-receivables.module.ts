import { Module } from '@nestjs/common';
import { CasheaReceivablesController } from './cashea-receivables.controller';
import { CasheaReceivablesService } from './cashea-receivables.service';
import { AuditLogModule } from '../audit-log/audit-log.module';

@Module({
  imports: [AuditLogModule],
  controllers: [CasheaReceivablesController],
  providers: [CasheaReceivablesService],
  exports: [CasheaReceivablesService],
})
export class CasheaReceivablesModule {}
