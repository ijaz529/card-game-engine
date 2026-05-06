import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { TournamentRound } from '@card-game/core';
import { TournamentService } from './tournament.service';

interface ReportResultDto {
  matchIndex: number;
  round: TournamentRound;
  winnerId: string;
}

@Controller('tournaments')
@UseGuards(JwtAuthGuard)
export class TournamentController {
  constructor(private readonly tournamentService: TournamentService) {}

  @Get()
  async listAvailable() {
    return this.tournamentService.getAvailableTournaments();
  }

  @Get('my')
  async getMyTournaments(@CurrentUser('id') userId: string) {
    return this.tournamentService.getMyTournaments(userId);
  }

  @Post('join-queue')
  async joinQueue(
    @CurrentUser('id') userId: string,
    @CurrentUser('username') username: string,
  ) {
    return this.tournamentService.joinQueue(userId, username ?? 'Player');
  }

  @Get(':id')
  async getBracket(@Param('id') tournamentId: string) {
    return this.tournamentService.getTournament(tournamentId);
  }

  @Post(':id/report-result')
  async reportResult(
    @Param('id') tournamentId: string,
    @Body() dto: ReportResultDto,
  ) {
    return this.tournamentService.reportResult(
      tournamentId,
      dto.matchIndex,
      dto.round,
      dto.winnerId,
    );
  }

  @Post(':id/forfeit')
  async forfeit(
    @Param('id') tournamentId: string,
    @CurrentUser('id') userId: string,
  ) {
    return this.tournamentService.forfeit(tournamentId, userId);
  }
}
