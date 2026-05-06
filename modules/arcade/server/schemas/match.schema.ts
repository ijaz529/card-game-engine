import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { MatchType, MatchStatus, Round } from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type MatchDocument = MatchEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class MatchEntity {
  @Prop({ required: true, type: String })
  type: MatchType;

  @Prop({ required: true, type: String, default: 'created' })
  status: MatchStatus;

  @Prop({ required: true })
  formatKey: string;

  @Prop({ required: true })
  playerCount: number;

  @Prop({ required: true })
  deckSize: number;

  @Prop({ default: null })
  difficulty: string | null;

  @Prop({ type: [String], required: true })
  playerIds: string[];

  @Prop({ required: true })
  coinTossWinnerId: string;

  @Prop({ default: null })
  winnerId: string | null;

  @Prop({ type: [Number], default: [] })
  playerCardCounts: number[];

  @Prop({ type: [String], default: [] })
  placements: string[];

  @Prop({ type: [MongooseSchema.Types.Mixed], default: [] })
  rounds: Round[];

  @Prop({ required: true, type: Date })
  startedAt: Date;

  @Prop({ default: null, type: Date })
  completedAt: Date | null;

  @Prop({ default: null, type: String })
  savedGameState: string | null;

  createdAt: Date;
  updatedAt: Date;
}

export const MatchSchema = SchemaFactory.createForClass(MatchEntity);
