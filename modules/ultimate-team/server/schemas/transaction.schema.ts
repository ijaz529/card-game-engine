import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { TransactionType } from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type TransactionDocument = TransactionEntity & Document;

const TRANSACTION_TYPES: TransactionType[] = [
  'match_reward',
  'pack_purchase',
  'market_purchase',
  'market_sale',
  'market_tax',
  'wager_escrow',
  'wager_payout',
  'wager_refund',
  'daily_reward',
  'achievement_reward',
  'tournament_entry',
  'tournament_prize',
  'fantasy_entry',
  'fantasy_prize',
  'iap_purchase',
  'iap_refund',
  'quick_sell',
  'admin_adjustment',
];

@Schema(BASE_SCHEMA_OPTIONS)
export class TransactionEntity {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, enum: TRANSACTION_TYPES })
  type: TransactionType;

  @Prop({ required: true })
  amount: number;

  @Prop({ required: true })
  balanceAfter: number;

  @Prop({ required: true })
  description: string;

  @Prop({ type: MongooseSchema.Types.Mixed, default: null })
  metadata: Record<string, any> | null;

  createdAt: Date;
  updatedAt: Date;
}

export const TransactionSchema = SchemaFactory.createForClass(TransactionEntity);

// Index for transaction history queries
TransactionSchema.index({ userId: 1, createdAt: -1 });
