import {
  Controller,
  Get,
  Param,
  Query,
  Inject,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { GameConfig, Card } from '@card-game/core';
import { GAME_CONFIG } from '@card-game/server';

interface CardDocument extends Card {
  _id: any;
}

interface ListCardsQuery {
  page?: string;
  limit?: string;
  search?: string;
  category?: string;
  starRating?: string;
  sort?: string;
  order?: 'asc' | 'desc';
  [key: string]: string | undefined;
}

@Controller('cards')
export class CollectionController {
  constructor(
    @InjectModel('Card') private readonly cardModel: Model<CardDocument>,
    @Inject(GAME_CONFIG) private readonly config: GameConfig,
  ) {}

  @Get()
  async listCards(@Query() query: ListCardsQuery) {
    const page = Math.max(1, parseInt(query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(query.limit || '20', 10)));
    const skip = (page - 1) * limit;

    const filter: Record<string, any> = {};

    // Search by name (case-insensitive partial match)
    if (query.search) {
      filter.name = { $regex: query.search, $options: 'i' };
    }

    // Filter by category
    if (query.category) {
      filter.category = query.category;
    }

    // Filter by star rating
    if (query.starRating) {
      filter.starRating = parseInt(query.starRating, 10);
    }

    // Filter by metadata fields (dynamic from config)
    for (const field of this.config.cards.metadataFields) {
      if (!field.filterable) continue;
      const value = query[field.key];
      if (value !== undefined) {
        filter[`metadata.${field.key}`] = field.type === 'number'
          ? parseInt(value, 10)
          : value;
      }
    }

    // Build sort
    const sortField = query.sort || 'name';
    const sortOrder = query.order === 'desc' ? -1 : 1;
    const sort: Record<string, 1 | -1> = { [sortField]: sortOrder };

    const [cards, total] = await Promise.all([
      this.cardModel
        .find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean()
        .exec(),
      this.cardModel.countDocuments(filter).exec(),
    ]);

    return {
      data: cards,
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

  @Get(':cardId')
  async getCard(@Param('cardId') cardId: string) {
    const card = await this.cardModel.findOne({ cardId }).lean().exec();

    if (!card) {
      throw new NotFoundException(`Card "${cardId}" not found`);
    }

    return { data: card };
  }
}
