import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { IAPService } from './iap.service';

interface VerifyReceiptDto {
  receiptData: string;
  productId: string;
}

@Controller('purchase')
@UseGuards(JwtAuthGuard)
export class IAPController {
  constructor(private readonly iapService: IAPService) {}

  @Post('verify-receipt')
  async verifyReceipt(
    @CurrentUser('id') userId: string,
    @Body() dto: VerifyReceiptDto,
  ) {
    const result = await this.iapService.verifyReceipt(
      userId,
      dto.receiptData,
      dto.productId,
    );
    return { data: result };
  }

  @Get('history')
  async getHistory(@CurrentUser('id') userId: string) {
    const transactions = await this.iapService.getTransactionHistory(userId);
    return { data: transactions };
  }
}
