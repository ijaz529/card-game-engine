import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { AchievementTier } from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type AchievementProgressDocument = AchievementProgressEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class AchievementProgressEntity {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true })
  achievementKey: string;

  @Prop({ default: 0 })
  currentValue: number;

  @Prop({ default: null, type: String })
  claimedTier: AchievementTier | null;

  createdAt: Date;
  updatedAt: Date;
}

export const AchievementProgressSchema = SchemaFactory.createForClass(
  AchievementProgressEntity,
);

AchievementProgressSchema.index(
  { userId: 1, achievementKey: 1 },
  { unique: true },
);
