import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { DailyRewardsService } from './daily-rewards.service';

@Controller('daily-rewards')
@UseGuards(JwtAuthGuard)
export class DailyRewardsController {
  constructor(private readonly dailyRewardsService: DailyRewardsService) {}

  @Get('streak')
  async getStreak(@CurrentUser('id') userId: string) {
    return this.dailyRewardsService.getStreak(userId);
  }

  @Post('claim')
  async claim(@CurrentUser('id') userId: string) {
    return this.dailyRewardsService.claimReward(userId);
  }
}
