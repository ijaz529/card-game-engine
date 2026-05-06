import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type SeasonDocument = SeasonEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class SeasonEntity {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true })
  seasonNumber: number;

  @Prop({ required: true, default: 10 })
  startDivision: number;

  @Prop({ default: null })
  endDivision: number | null;

  @Prop({ default: 0 })
  matchesPlayed: number;

  @Prop({ default: 0 })
  wins: number;

  @Prop({ default: 0 })
  losses: number;

  @Prop({ default: 0 })
  xpEarned: number;

  @Prop({ default: 0 })
  trophiesEarned: number;

  @Prop({ default: false })
  completed: boolean;

  @Prop({ required: true, type: Date })
  startedAt: Date;

  @Prop({ default: null, type: Date })
  completedAt: Date | null;

  @Prop({ required: true, type: Date })
  expiresAt: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const SeasonSchema = SchemaFactory.createForClass(SeasonEntity);

SeasonSchema.index({ userId: 1, completed: 1 });
SeasonSchema.index({ userId: 1, seasonNumber: -1 });
