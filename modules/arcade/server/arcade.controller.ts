import {
  Controller,
  Post,
  Get,
  Body,
  UseGuards,
  NotFoundException,
} from '@nestjs/common';
import { ActiveMatch } from '@card-game/core';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { ArcadeService } from './arcade.service';

interface CreateCpuMatchDto {
  deckSize: number;
  difficulty: string;
  formatKey: string;
  disabledCardIds?: string[];
  disabledMetadata?: Record<string, string[]>;
}

@Controller('game')
@UseGuards(JwtAuthGuard)
export class ArcadeController {
  constructor(private readonly arcadeService: ArcadeService) {}

  @Post('cpu')
  async createCpuMatch(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCpuMatchDto,
  ): Promise<ActiveMatch> {
    return this.arcadeService.createCpuMatch(
      userId,
      dto.deckSize,
      dto.difficulty,
      dto.formatKey,
      dto.disabledCardIds,
      dto.disabledMetadata,
    );
  }

  @Get('active')
  async getActiveMatch(
    @CurrentUser('id') userId: string,
  ): Promise<ActiveMatch> {
    const match = this.arcadeService.getActiveMatch(userId);
    if (!match) {
      throw new NotFoundException('No active match found');
    }
    return match;
  }
}
