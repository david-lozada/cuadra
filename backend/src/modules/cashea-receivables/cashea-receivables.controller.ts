import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CasheaReceivablesService } from './cashea-receivables.service';
import { CasheaReceivableQueryDto } from './dto/cashea-receivable-query.dto';
import { SettleCasheaReceivableDto } from './dto/settle-cashea-receivable.dto';
import {
  MinOrgLevel,
  ROLE_LEVEL,
} from '../../common/decorators/min-level.decorator';
import { PlanLevel } from '../../common/decorators/plan-level.decorator';

@Controller('cashea-receivables')
@PlanLevel('basico')
@MinOrgLevel(ROLE_LEVEL.manager)
export class CasheaReceivablesController {
  constructor(private readonly service: CasheaReceivablesService) {}

  @Get()
  findAll(@Query() query: CasheaReceivableQueryDto) {
    return this.service.findAll(query);
  }

  @Post(':id/settle')
  settle(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SettleCasheaReceivableDto,
  ) {
    return this.service.settle(id, dto);
  }
}
