import { Controller, Get, Param } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Public } from '../../common/decorators/public.decorator';
import { PublicReceiptsService } from './public-receipts.service';

@Controller('public/receipts')
@Public()
export class PublicReceiptsController {
  constructor(private readonly receipts: PublicReceiptsService) {}

  @Get(':token')
  @Throttle({ default: { limit: 60, ttl: 60000 } })
  async getByToken(@Param('token') token: string) {
    return this.receipts.getPublicReceipt(token);
  }
}
