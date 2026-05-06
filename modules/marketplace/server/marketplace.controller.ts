import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard, CurrentUser } from '@card-game/server';
import { MarketplaceService } from './marketplace.service';

interface CreateListingDto {
  ownedCardId: string;
  startBid: number;
  buyNowPrice?: number;
  durationHours?: number;
}

interface BidDto {
  amount: number;
}

interface ListingQueryDto {
  page?: string;
  limit?: string;
  category?: string;
  stars?: string;
  minPrice?: string;
  maxPrice?: string;
  search?: string;
}

@Controller('ut/market')
@UseGuards(JwtAuthGuard)
export class MarketplaceController {
  constructor(private readonly marketplaceService: MarketplaceService) {}

  @Get()
  async getListings(@Query() query: ListingQueryDto) {
    return this.marketplaceService.getListings({
      page: query.page ? parseInt(query.page, 10) : undefined,
      limit: query.limit ? parseInt(query.limit, 10) : undefined,
      category: query.category,
      stars: query.stars ? parseInt(query.stars, 10) : undefined,
      minPrice: query.minPrice ? parseInt(query.minPrice, 10) : undefined,
      maxPrice: query.maxPrice ? parseInt(query.maxPrice, 10) : undefined,
      search: query.search,
    });
  }

  @Post('list')
  async createListing(
    @CurrentUser('id') userId: string,
    @Body() dto: CreateListingDto,
  ) {
    return this.marketplaceService.createListing(
      userId,
      dto.ownedCardId,
      dto.startBid,
      dto.buyNowPrice ?? null,
      dto.durationHours,
    );
  }

  @Post(':id/bid')
  async bid(
    @CurrentUser('id') userId: string,
    @Param('id') listingId: string,
    @Body() dto: BidDto,
  ) {
    return this.marketplaceService.bid(userId, listingId, dto.amount);
  }

  @Post(':id/buy-now')
  async buyNow(
    @CurrentUser('id') userId: string,
    @Param('id') listingId: string,
  ) {
    return this.marketplaceService.buyNow(userId, listingId);
  }

  @Post('system/:cardId/buy')
  async buySystem(
    @CurrentUser('id') userId: string,
    @Param('cardId') cardId: string,
  ) {
    return this.marketplaceService.buySystem(userId, cardId);
  }

  @Delete(':id')
  async cancelListing(
    @CurrentUser('id') userId: string,
    @Param('id') listingId: string,
  ) {
    await this.marketplaceService.cancelListing(userId, listingId);
    return { success: true };
  }

  @Get('my-listings')
  async getMyListings(@CurrentUser('id') userId: string) {
    return this.marketplaceService.getMyListings(userId);
  }
}
