import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { WagerType, EscrowStatus, WagerEntry } from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type WagerDocument = WagerEntity & Document;

const WAGER_TYPES: WagerType[] = ['coins', 'card'];
const ESCROW_STATUSES: EscrowStatus[] = ['pending', 'active', 'resolved', 'refunded', 'failed'];

@Schema(BASE_SCHEMA_OPTIONS)
export class WagerEntity {
  @Prop({ required: true, unique: true, index: true })
  matchId: string;

  @Prop({ required: true, enum: WAGER_TYPES })
  type: WagerType;

  @Prop({ required: true, enum: ESCROW_STATUSES, default: 'pending' })
  status: EscrowStatus;

  @Prop({ type: [MongooseSchema.Types.Mixed], default: [] })
  entries: WagerEntry[];

  @Prop({ default: null })
  winnerId: string | null;

  @Prop({ default: null, type: Date })
  resolvedAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

export const WagerSchema = SchemaFactory.createForClass(WagerEntity);

WagerSchema.index({ status: 1 });
WagerSchema.index({ 'entries.playerId': 1 });
