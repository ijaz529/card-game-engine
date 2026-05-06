import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { AcquiredFrom } from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type OwnedCardDocument = OwnedCardEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class OwnedCardEntity {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true, index: true })
  cardId: string;

  @Prop({
    required: true,
    enum: ['starter', 'pack', 'market', 'wager', 'reward', 'trade'],
  })
  acquiredFrom: AcquiredFrom;

  @Prop({ required: true, default: () => new Date() })
  acquiredAt: Date;

  @Prop({ default: true })
  tradeable: boolean;

  @Prop({ default: false })
  locked: boolean;

  @Prop({ enum: ['squad', 'wager', 'listing'], default: null })
  lockReason: string | null;

  createdAt: Date;
  updatedAt: Date;
}

export const OwnedCardSchema = SchemaFactory.createForClass(OwnedCardEntity);

// Compound index for efficient lookups
OwnedCardSchema.index({ userId: 1, cardId: 1 });
OwnedCardSchema.index({ userId: 1, locked: 1 });
