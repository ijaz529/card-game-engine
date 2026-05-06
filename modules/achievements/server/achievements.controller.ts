import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { AchievementTier } from '@card-game/core';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { AchievementsService } from './achievements.service';

interface ClaimDto {
  tier: AchievementTier;
}

@Controller('achievements')
@UseGuards(JwtAuthGuard)
export class AchievementsController {
  constructor(private readonly achievementsService: AchievementsService) {}

  @Get()
  async getAllWithProgress(@CurrentUser('id') userId: string) {
    return this.achievementsService.getProgress(userId);
  }

  @Post(':key/claim')
  async claimReward(
    @CurrentUser('id') userId: string,
    @Param('key') key: string,
    @Body() dto: ClaimDto,
  ) {
    return this.achievementsService.claimReward(userId, key, dto.tier);
  }
}
