import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { WagersService } from './wagers.service';

interface CreateCoinWagerDto {
  matchId: string;
  amount: number;
}

interface CreateCardWagerDto {
  matchId: string;
  cardId: string;
}

@Controller('wagers')
@UseGuards(JwtAuthGuard)
export class WagersController {
  constructor(private readonly wagersService: WagersService) {}

  @Get(':matchId')
  async getWager(@Param('matchId') matchId: string) {
    const wager = await this.wagersService.getActiveWager(matchId);
    return { data: wager };
  }

  @Post('coin')
  async createCoinWager(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCoinWagerDto,
  ) {
    // In a full implementation, the opponent is determined by the match.
    // Here we accept the caller as player1; player2 is resolved via matchId.
    // For the API layer, we store the request and the match service pairs it.
    const wager = await this.wagersService.createCoinWager(
      dto.matchId,
      userId,
      '', // player2Id is resolved when opponent accepts
      dto.amount,
    );
    return { data: wager };
  }

  @Post('card')
  async createCardWager(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateCardWagerDto,
  ) {
    // Similar to coin wager — card details are validated in the service.
    // Star rating and opponent card are resolved when the opponent accepts.
    const wager = await this.wagersService.createCardWager(
      dto.matchId,
      userId,
      dto.cardId,
      0, // Star rating resolved from card data
      '', // player2Id resolved when opponent accepts
      '', // card2Id resolved when opponent accepts
      0,
    );
    return { data: wager };
  }
}
