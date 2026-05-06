import {
  Controller,
  Get,
  Post,
  Param,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { PacksService } from './packs.service';

@Controller('ut/packs')
@UseGuards(JwtAuthGuard)
export class PacksController {
  constructor(private readonly packsService: PacksService) {}

  @Get()
  getAvailablePacks() {
    return { data: this.packsService.getAvailablePacks() };
  }

  @Post(':key/open')
  async openPack(
    @CurrentUser('id') userId: string,
    @Param('key') packKey: string,
  ) {
    return this.packsService.openPack(userId, packKey);
  }

  @Post('daily')
  async claimDailyPack(@CurrentUser('id') userId: string) {
    return this.packsService.claimDailyPack(userId);
  }
}
