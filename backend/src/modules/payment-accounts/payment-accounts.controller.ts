import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { CreatePaymentAccountDto } from './dto/create-payment-account.dto';
import { ListPaymentAccountsQueryDto } from './dto/list-payment-accounts-query.dto';
import { TogglePaymentAccountDto } from './dto/toggle-payment-account.dto';
import { UpdatePaymentAccountDto } from './dto/update-payment-account.dto';
import { PaymentAccountsService } from './payment-accounts.service';

@Controller('payment-accounts')
export class PaymentAccountsController {
  constructor(
    private readonly paymentAccountsService: PaymentAccountsService,
  ) {}

  @Get()
  @MinOrgLevel(ROLE_LEVEL.employee)
  findAll(@Query() query: ListPaymentAccountsQueryDto) {
    return this.paymentAccountsService.list(query.active === true);
  }

  @Get(':id')
  @MinOrgLevel(ROLE_LEVEL.employee)
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentAccountsService.findOne(id);
  }

  @Post()
  @MinOrgLevel(ROLE_LEVEL.manager)
  create(@Body() dto: CreatePaymentAccountDto) {
    return this.paymentAccountsService.create(dto);
  }

  @Patch(':id')
  @MinOrgLevel(ROLE_LEVEL.manager)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentAccountDto,
  ) {
    return this.paymentAccountsService.update(id, dto);
  }

  @Patch(':id/active')
  @MinOrgLevel(ROLE_LEVEL.manager)
  setActive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TogglePaymentAccountDto,
  ) {
    return this.paymentAccountsService.setActive(id, dto.isActive);
  }

  @Post(':id/default')
  @MinOrgLevel(ROLE_LEVEL.manager)
  setDefault(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentAccountsService.setDefault(id);
  }

  @Delete(':id')
  @MinOrgLevel(ROLE_LEVEL.manager)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentAccountsService.remove(id);
  }
}
