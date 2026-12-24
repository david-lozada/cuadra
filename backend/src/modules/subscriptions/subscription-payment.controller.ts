import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  ParseUUIDPipe,
  Query,
  StreamableFile,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { SubscriptionPaymentService } from './subscription-payment.service';
import {
  CreateSubscriptionPaymentDto,
  ReviewSubscriptionPaymentDto,
  UpdateFiscalProfileDto,
} from './subscription-payment.dto';
import { AdminSubscriptionPaymentsQueryDto } from './dto/admin-subscription-payments-query.dto';
import { ValidateDiscountDto } from './dto/validate-discount.dto';
import { ActiveDiscountQueryDto } from './dto/active-discount-query.dto';
import { SubscriptionInvoiceService } from './subscription-invoice.service';
import {
  MinLevel,
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('subscription-payments')
export class SubscriptionPaymentController {
  constructor(
    private readonly service: SubscriptionPaymentService,
    private readonly invoices: SubscriptionInvoiceService,
  ) {}

  @Get('config')
  @MinOrgLevel(ROLE_LEVEL.executive)
  getConfig() {
    return this.service.getSystemConfig();
  }

  @Get('plans')
  @MinOrgLevel(ROLE_LEVEL.executive)
  getPlans() {
    return this.service.getActivePlans();
  }

  @Get('fiscal-profile')
  @MinOrgLevel(ROLE_LEVEL.executive)
  getFiscalProfile() {
    return this.invoices.getFiscalProfile();
  }

  @Patch('fiscal-profile')
  @MinOrgLevel(ROLE_LEVEL.executive)
  updateFiscalProfile(@Body() dto: UpdateFiscalProfileDto) {
    return this.invoices.updateFiscalProfile(dto);
  }

  @Get('active-discount')
  @MinOrgLevel(ROLE_LEVEL.executive)
  getActiveDiscount(@Query() query: ActiveDiscountQueryDto) {
    return this.service.getActiveDiscount(query);
  }

  @Post('validate-discount')
  @MinOrgLevel(ROLE_LEVEL.executive)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  validateDiscount(@Body() dto: ValidateDiscountDto) {
    return this.service.validateDiscount(dto);
  }

  @Get()
  @MinOrgLevel(ROLE_LEVEL.executive)
  findAll(@Query('status') status?: string) {
    return this.service.findAll(status);
  }

  /** Platform admin: cross-tenant payment queue. */
  @Get('admin')
  @MinLevel(ROLE_LEVEL.admin)
  findAllAdmin(@Query() query: AdminSubscriptionPaymentsQueryDto) {
    return this.service.findAllAdmin(query);
  }

  /** Platform admin: view a submitted proof without tenant impersonation. */
  @Get('admin/:id/proof')
  @MinLevel(ROLE_LEVEL.admin)
  async serveAdminProof(@Param('id', ParseUUIDPipe) id: string) {
    const opened = await this.service.openAdminProof(id);
    return new StreamableFile(opened.stream, {
      type: opened.contentType,
      disposition: `inline; filename="${opened.filename}"`,
    });
  }

  @Post()
  @MinOrgLevel(ROLE_LEVEL.executive)
  create(
    @Body() dto: CreateSubscriptionPaymentDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.create(dto, userId);
  }

  /** Platform admin: approve/reject any org's subscription payment. */
  @Patch(':id/review')
  @MinLevel(ROLE_LEVEL.admin)
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewSubscriptionPaymentDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.review(id, dto, userId);
  }
}
