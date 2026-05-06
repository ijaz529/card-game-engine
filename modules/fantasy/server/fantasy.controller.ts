import {
  Controller,
  Get,
  Post,
  Put,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { ContestStatus, FantasySelection } from '@card-game/core';
import { FantasyService } from './fantasy.service';

interface UpdateTeamDto {
  selections: FantasySelection[];
  captainId?: string;
  viceCaptainId?: string;
}

@Controller('fantasy')
@UseGuards(JwtAuthGuard)
export class FantasyController {
  constructor(private readonly fantasyService: FantasyService) {}

  @Get('contests')
  async getContests(@Query('status') status?: ContestStatus) {
    const contests = await this.fantasyService.getContests(status);
    return { data: contests };
  }

  @Post('contests/:id/enter')
  async enterContest(
    @CurrentUser('id') userId: string,
    @Param('id') contestId: string,
  ) {
    const entry = await this.fantasyService.enterContest(userId, contestId);
    return { data: entry };
  }

  @Put('entries/:id/team')
  async updateTeam(
    @CurrentUser('id') userId: string,
    @Param('id') entryId: string,
    @Body() dto: UpdateTeamDto,
  ) {
    const entry = await this.fantasyService.updateTeam(
      userId,
      entryId,
      dto.selections,
      dto.captainId,
      dto.viceCaptainId,
    );
    return { data: entry };
  }

  @Get('contests/:id/leaderboard')
  async getLeaderboard(@Param('id') contestId: string) {
    const entries = await this.fantasyService.getLeaderboard(contestId);
    return { data: entries };
  }

  @Get('history')
  async getHistory(@CurrentUser('id') userId: string) {
    const entries = await this.fantasyService.getHistory(userId);
    return { data: entries };
  }
}
