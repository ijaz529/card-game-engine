import {
  Controller,
  Post,
  Get,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { UTService } from './ut.service';

interface OnboardDto {
  countryOrMetadata?: Record<string, string | number | boolean>;
}

interface UpdateSquadDto {
  cardIds: string[];
}

interface ClubQueryDto {
  page?: string;
  limit?: string;
  category?: string;
  stars?: string;
  search?: string;
}

@Controller('ut')
@UseGuards(JwtAuthGuard)
export class UTController {
  constructor(private readonly utService: UTService) {}

  @Post('onboard')
  async onboard(
    @CurrentUser('id') userId: string,
    @Body() dto: OnboardDto,
  ) {
    return this.utService.onboard(userId, dto.countryOrMetadata);
  }

  @Get('balance')
  async getBalance(@CurrentUser('id') userId: string) {
    const balance = await this.utService.getBalance(userId);
    return { balance };
  }

  @Get('club')
  async getClub(
    @CurrentUser('id') userId: string,
    @Query() query: ClubQueryDto,
  ) {
    return this.utService.getClub(userId, {
      page: query.page ? parseInt(query.page, 10) : undefined,
      limit: query.limit ? parseInt(query.limit, 10) : undefined,
      category: query.category,
      stars: query.stars ? parseInt(query.stars, 10) : undefined,
      search: query.search,
    });
  }

  @Get('club/:id/quick-sell-value')
  async getQuickSellValue(
    @CurrentUser('id') userId: string,
    @Param('id') ownedCardId: string,
  ) {
    const value = await this.utService.getQuickSellValue(userId, ownedCardId);
    return { value };
  }

  @Post('club/:id/quick-sell')
  async quickSell(
    @CurrentUser('id') userId: string,
    @Param('id') ownedCardId: string,
  ) {
    return this.utService.quickSell(userId, ownedCardId);
  }

  @Get('squad')
  async getSquad(@CurrentUser('id') userId: string) {
    return this.utService.getSquad(userId);
  }

  @Put('squad')
  async updateSquad(
    @CurrentUser('id') userId: string,
    @Body() dto: UpdateSquadDto,
  ) {
    return this.utService.updateSquad(userId, dto.cardIds);
  }

  @Get('squad/autofill')
  async autofillSquad(@CurrentUser('id') userId: string) {
    return this.utService.autofillSquadForUser(userId);
  }
}
