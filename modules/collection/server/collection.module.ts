import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Schema } from 'mongoose';
import { GameConfig } from '@card-game/core';
import { GAME_CONFIG, BASE_SCHEMA_OPTIONS } from '@card-game/server';
import { CollectionController } from './collection.controller';

/**
 * Card schema used by the arcade module for card storage.
 * Uses a flexible schema to support any stat/metadata shape.
 */
const CardSchema = new Schema(
  {
    cardId: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, index: true },
    nickname: { type: String },
    imageUrl: { type: String, required: true },
    thumbnailUrl: { type: String },
    starRating: { type: Number, required: true, index: true },
    category: { type: String, index: true },
    stats: { type: Schema.Types.Mixed, required: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  BASE_SCHEMA_OPTIONS,
);

@Module({})
export class CollectionModule {
  static forRoot(config: GameConfig): DynamicModule {
    return {
      module: CollectionModule,
      imports: [
        MongooseModule.forFeature([{ name: 'Card', schema: CardSchema }]),
      ],
      controllers: [CollectionController],
      providers: [
        {
          provide: GAME_CONFIG,
          useValue: config,
        },
      ],
    };
  }
}
