import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';
import { ListingEntity, ListingDocument } from './schemas/listing.schema';
import { OwnedCardEntity, OwnedCardDocument } from '../../ultimate-team/server/schemas/owned-card.schema';
import { CardEntity, CardDocument } from '../../arcade/server/schemas/card.schema';
import { UTService } from '../../ultimate-team/server/ut.service';

interface ListingFilters {
  page?: number;
  limit?: number;
  category?: string;
  stars?: number;
  minPrice?: number;
  maxPrice?: number;
  search?: string;
  status?: string;
}

@Injectable()
export class MarketplaceService {
  constructor(
    @InjectModel(ListingEntity.name)
    private readonly listingModel: Model<ListingDocument>,
    @InjectModel(OwnedCardEntity.name)
    private readonly ownedCardModel: Model<OwnedCardDocument>,
    @InjectModel(CardEntity.name)
    private readonly cardModel: Model<CardDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
    private readonly utService: UTService,
  ) {}

  // ─── Create Listing ───

  async createListing(
    userId: string,
    ownedCardId: string,
    startBid: number,
    buyNowPrice: number | null,
    durationHours: number = 24,
  ): Promise<ListingDocument> {
    const ownedCard = await this.ownedCardModel.findOne({
      _id: ownedCardId,
      userId,
    });

    if (!ownedCard) {
      throw new NotFoundException('Owned card not found');
    }

    if (ownedCard.locked) {
      throw new BadRequestException(
        `Card is locked (${ownedCard.lockReason}). Remove it first.`,
      );
    }

    if (!ownedCard.tradeable) {
      throw new BadRequestException('This card cannot be listed');
    }

    if (startBid <= 0) {
      throw new BadRequestException('Starting bid must be greater than 0');
    }

    if (buyNowPrice !== null && buyNowPrice <= startBid) {
      throw new BadRequestException(
        'Buy-now price must be greater than starting bid',
      );
    }

    // Lock the card
    await this.ownedCardModel.updateOne(
      { _id: ownedCardId },
      { locked: true, lockReason: 'listing' },
    );

    const expiresAt = new Date();
    expiresAt.setHours(expiresAt.getHours() + durationHours);

    const listing = await this.listingModel.create({
      sellerId: userId,
      isSystem: false,
      cardId: ownedCard.cardId,
      ownedCardId,
      startBid,
      currentBid: 0,
      currentBidderId: null,
      buyNowPrice,
      status: 'active',
      bidHistory: [],
      expiresAt,
    });

    return listing as ListingDocument;
  }

  // ─── Bid ───

  async bid(
    userId: string,
    listingId: string,
    amount: number,
  ): Promise<ListingDocument> {
    const listing = await this.listingModel.findById(listingId);
    if (!listing) {
      throw new NotFoundException('Listing not found');
    }

    if (listing.status !== 'active') {
      throw new BadRequestException('Listing is no longer active');
    }

    if (listing.sellerId === userId) {
      throw new ForbiddenException('Cannot bid on your own listing');
    }

    const minBid = listing.currentBid > 0 ? listing.currentBid + 1 : listing.startBid;
    if (amount < minBid) {
      throw new BadRequestException(
        `Bid must be at least ${minBid} coins`,
      );
    }

    // Deduct coins from bidder
    await this.utService.updateBalance(
      userId,
      -amount,
      'market_purchase',
      `Bid on listing ${listingId}`,
      { listingId, amount },
    );

    // Refund previous highest bidder
    if (listing.currentBidderId && listing.currentBid > 0) {
      await this.utService.updateBalance(
        listing.currentBidderId,
        listing.currentBid,
        'market_purchase',
        `Outbid refund for listing ${listingId}`,
        { listingId, refundAmount: listing.currentBid },
      );
    }

    // Update listing
    listing.currentBid = amount;
    listing.currentBidderId = userId;
    listing.bidHistory.push({
      bidderId: userId,
      amount,
      timestamp: new Date(),
    });

    await listing.save();
    return listing;
  }

  // ─── Buy Now ───

  async buyNow(
    userId: string,
    listingId: string,
  ): Promise<{ listing: ListingDocument }> {
    const listing = await this.listingModel.findById(listingId);
    if (!listing) {
      throw new NotFoundException('Listing not found');
    }

    if (listing.status !== 'active') {
      throw new BadRequestException('Listing is no longer active');
    }

    if (!listing.buyNowPrice) {
      throw new BadRequestException('This listing does not have a buy-now option');
    }

    if (listing.sellerId === userId) {
      throw new ForbiddenException('Cannot buy your own listing');
    }

    const price = listing.buyNowPrice;
    const taxRate = this.config.economy?.marketplaceTax ?? 0.05;
    const tax = Math.floor(price * taxRate);
    const sellerReceives = price - tax;

    // Deduct coins from buyer
    await this.utService.updateBalance(
      userId,
      -price,
      'market_purchase',
      `Buy-now on listing ${listingId}`,
      { listingId, price },
    );

    // Refund previous highest bidder if any
    if (listing.currentBidderId && listing.currentBid > 0) {
      await this.utService.updateBalance(
        listing.currentBidderId,
        listing.currentBid,
        'market_purchase',
        `Outbid refund (buy-now) for listing ${listingId}`,
        { listingId, refundAmount: listing.currentBid },
      );
    }

    // Pay seller (minus tax)
    if (!listing.isSystem) {
      await this.utService.updateBalance(
        listing.sellerId,
        sellerReceives,
        'market_sale',
        `Sale of card (listing ${listingId})`,
        { listingId, gross: price, tax },
      );
    }

    // Transfer card ownership
    if (listing.ownedCardId) {
      await this.ownedCardModel.updateOne(
        { _id: listing.ownedCardId },
        {
          userId,
          acquiredFrom: 'market',
          acquiredAt: new Date(),
          locked: false,
          lockReason: null,
        },
      );
    } else {
      // System listing — create new owned card
      await this.ownedCardModel.create({
        userId,
        cardId: listing.cardId,
        acquiredFrom: 'market',
        acquiredAt: new Date(),
        tradeable: true,
        locked: false,
      });
    }

    // Mark listing as sold
    listing.status = 'sold';
    listing.currentBid = price;
    listing.currentBidderId = userId;
    await listing.save();

    return { listing };
  }

  // ─── Buy System Listing ───

  async buySystem(
    userId: string,
    cardId: string,
  ): Promise<{ listing: ListingDocument }> {
    const listing = await this.listingModel.findOne({
      cardId,
      isSystem: true,
      status: 'active',
    });

    if (!listing) {
      throw new NotFoundException('System listing not found for this card');
    }

    return this.buyNow(userId, (listing as any)._id.toString());
  }

  // ─── Cancel Listing ───

  async cancelListing(
    userId: string,
    listingId: string,
  ): Promise<void> {
    const listing = await this.listingModel.findById(listingId);
    if (!listing) {
      throw new NotFoundException('Listing not found');
    }

    if (listing.sellerId !== userId) {
      throw new ForbiddenException('You can only cancel your own listings');
    }

    if (listing.status !== 'active') {
      throw new BadRequestException('Listing is no longer active');
    }

    if (listing.currentBidderId && listing.currentBid > 0) {
      throw new BadRequestException('Cannot cancel listing with active bids');
    }

    // Unlock the card
    if (listing.ownedCardId) {
      await this.ownedCardModel.updateOne(
        { _id: listing.ownedCardId },
        { locked: false, lockReason: null },
      );
    }

    listing.status = 'cancelled';
    await listing.save();
  }

  // ─── Get Listings ───

  async getListings(filters: ListingFilters = {}) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const skip = (page - 1) * limit;

    const query: Record<string, any> = {
      status: filters.status ?? 'active',
    };

    // Filter by card attributes (category, stars, search)
    let cardIdFilter: string[] | null = null;

    if (filters.category || filters.stars || filters.search) {
      const cardQuery: Record<string, any> = {};
      if (filters.category) cardQuery.category = filters.category;
      if (filters.stars) cardQuery.starRating = filters.stars;
      if (filters.search) {
        cardQuery.name = { $regex: filters.search, $options: 'i' };
      }
      const matchingCards = await this.cardModel
        .find(cardQuery)
        .select('cardId')
        .lean();
      cardIdFilter = matchingCards.map((c) => c.cardId);
      query.cardId = { $in: cardIdFilter };
    }

    // Price range filter
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      const priceFilter: Record<string, any> = {};
      if (filters.minPrice !== undefined) priceFilter.$gte = filters.minPrice;
      if (filters.maxPrice !== undefined) priceFilter.$lte = filters.maxPrice;

      // Filter on buyNowPrice or currentBid
      query.$or = [
        { buyNowPrice: priceFilter },
        { currentBid: priceFilter },
      ];
    }

    const [listings, total] = await Promise.all([
      this.listingModel
        .find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      this.listingModel.countDocuments(query),
    ]);

    // Resolve card details
    const cardIds = [...new Set(listings.map((l) => l.cardId))];
    const cards = await this.cardModel
      .find({ cardId: { $in: cardIds } })
      .lean();
    const cardMap = new Map(cards.map((c) => [c.cardId, c]));

    const enrichedListings = listings.map((listing) => ({
      ...listing,
      card: cardMap.get(listing.cardId) ?? null,
    }));

    return {
      data: enrichedListings,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }

  // ─── My Listings ───

  async getMyListings(userId: string) {
    const listings = await this.listingModel
      .find({ sellerId: userId })
      .sort({ createdAt: -1 })
      .lean();

    const cardIds = [...new Set(listings.map((l) => l.cardId))];
    const cards = await this.cardModel
      .find({ cardId: { $in: cardIds } })
      .lean();
    const cardMap = new Map(cards.map((c) => [c.cardId, c]));

    return listings.map((listing) => ({
      ...listing,
      card: cardMap.get(listing.cardId) ?? null,
    }));
  }

  // ─── Resolve Expired Auctions (Cron) ───

  async resolveExpiredAuctions(): Promise<number> {
    const now = new Date();
    const expiredListings = await this.listingModel.find({
      status: 'active',
      expiresAt: { $lte: now },
    });

    let resolved = 0;

    for (const listing of expiredListings) {
      if (listing.currentBidderId && listing.currentBid > 0) {
        // Auction won — transfer card to winner
        const taxRate = this.config.economy?.marketplaceTax ?? 0.05;
        const tax = Math.floor(listing.currentBid * taxRate);
        const sellerReceives = listing.currentBid - tax;

        // Pay seller
        if (!listing.isSystem) {
          await this.utService.updateBalance(
            listing.sellerId,
            sellerReceives,
            'market_sale',
            `Auction sale (listing ${(listing as any)._id})`,
            { listingId: (listing as any)._id.toString(), gross: listing.currentBid, tax },
          );
        }

        // Transfer card
        if (listing.ownedCardId) {
          await this.ownedCardModel.updateOne(
            { _id: listing.ownedCardId },
            {
              userId: listing.currentBidderId,
              acquiredFrom: 'market',
              acquiredAt: new Date(),
              locked: false,
              lockReason: null,
            },
          );
        } else {
          await this.ownedCardModel.create({
            userId: listing.currentBidderId,
            cardId: listing.cardId,
            acquiredFrom: 'market',
            acquiredAt: new Date(),
            tradeable: true,
            locked: false,
          });
        }

        listing.status = 'sold';
      } else {
        // No bids — expire and unlock card
        if (listing.ownedCardId) {
          await this.ownedCardModel.updateOne(
            { _id: listing.ownedCardId },
            { locked: false, lockReason: null },
          );
        }
        listing.status = 'expired';
      }

      await listing.save();
      resolved++;
    }

    return resolved;
  }
}
