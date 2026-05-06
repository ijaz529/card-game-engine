import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type DailyStreakDocument = DailyStreakEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class DailyStreakEntity {
  @Prop({ required: true, unique: true, index: true })
  userId: string;

  @Prop({ default: 0 })
  currentStreak: number;

  @Prop({ default: null, type: Date })
  lastClaimDate: Date | null;

  @Prop({ default: false })
  claimedToday: boolean;

  createdAt: Date;
  updatedAt: Date;
}

export const DailyStreakSchema = SchemaFactory.createForClass(DailyStreakEntity);
