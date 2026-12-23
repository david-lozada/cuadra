import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  StreamableFile,
} from '@nestjs/common';
import { SubscriptionInvoiceService } from './subscription-invoice.service';
import {
  MinLevel,
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';

@Controller('subscription-invoices')
export class SubscriptionInvoiceController {
  constructor(private readonly invoices: SubscriptionInvoiceService) {}

  /** Platform admin: download any organization's commercial receipt. */
  @Get('admin/:id/pdf')
  @MinLevel(ROLE_LEVEL.admin)
  async downloadAdminPdf(@Param('id', ParseUUIDPipe) id: string) {
    const file = await this.invoices.renderPdfForAdmin(id);
    return new StreamableFile(file.buffer, {
      type: file.contentType,
      disposition: `attachment; filename="${file.filename}"`,
    });
  }

  /** Tenant executive: download a receipt that belongs to the current org. */
  @Get(':id/pdf')
  @MinOrgLevel(ROLE_LEVEL.executive)
  async downloadPdf(@Param('id', ParseUUIDPipe) id: string) {
    const file = await this.invoices.renderPdfForTenant(id);
    return new StreamableFile(file.buffer, {
      type: file.contentType,
      disposition: `attachment; filename="${file.filename}"`,
    });
  }
}
