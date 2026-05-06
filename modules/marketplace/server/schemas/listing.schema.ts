import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { ListingStatus } from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export interface BidHistoryEntry {
  bidderId: string;
  amount: number;
  timestamp: Date;
}

export type ListingDocument = ListingEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class ListingEntity {
  @Prop({ required: true, index: true })
  sellerId: string;

  @Prop({ default: false })
  isSystem: boolean;

  @Prop({ required: true, index: true })
  cardId: string;

  @Prop({ default: null })
  ownedCardId: string | null;

  @Prop({ required: true, min: 0 })
  startBid: number;

  @Prop({ default: 0 })
  currentBid: number;

  @Prop({ default: null })
  currentBidderId: string | null;

  @Prop({ default: null })
  buyNowPrice: number | null;

  @Prop({
    required: true,
    enum: ['active', 'sold', 'expired', 'cancelled'],
    default: 'active',
    index: true,
  })
  status: ListingStatus;

  @Prop({
    type: [
      {
        bidderId: { type: String, required: true },
        amount: { type: Number, required: true },
        timestamp: { type: Date, required: true },
      },
    ],
    default: [],
  })
  bidHistory: BidHistoryEntry[];

  @Prop({ default: null, index: true })
  expiresAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

export const ListingSchema = SchemaFactory.createForClass(ListingEntity);

// Indexes for marketplace queries
ListingSchema.index({ status: 1, expiresAt: 1 });
ListingSchema.index({ sellerId: 1, status: 1 });
ListingSchema.index({ cardId: 1, status: 1 });
