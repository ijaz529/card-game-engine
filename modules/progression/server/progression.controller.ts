import {
  Controller,
  Get,
  Query,
  UseGuards,
  Inject,
} from '@nestjs/common';
import { GameConfig } from '@card-game/core';
import { JwtAuthGuard, CurrentUser, GAME_CONFIG } from '@card-game/server';
import { ProgressionService } from './progression.service';

@Controller('progression')
@UseGuards(JwtAuthGuard)
export class ProgressionController {
  constructor(
    private readonly progressionService: ProgressionService,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  @Get('season')
  async getCurrentSeason(@CurrentUser('id') userId: string) {
    return this.progressionService.getCurrentSeason(userId);
  }

  @Get('season/history')
  async getSeasonHistory(@CurrentUser('id') userId: string) {
    return this.progressionService.getSeasonHistory(userId);
  }

  @Get('divisions')
  getDivisions() {
    return {
      divisions: this.config.progression?.divisions ?? [],
    };
  }

  @Get('leaderboard')
  async getLeaderboard(@Query('division') division?: string) {
    if (division) {
      const divisionNum = parseInt(division, 10);
      if (!isNaN(divisionNum)) {
        return this.progressionService.getDivisionRankings(divisionNum);
      }
    }
    return this.progressionService.getGlobalRankings();
  }
}
