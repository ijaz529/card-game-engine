import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import {
  TournamentStatus,
  TournamentSlot,
  TournamentMatch,
  TournamentPrize,
} from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type TournamentDocument = TournamentEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class TournamentEntity {
  @Prop({ required: true, type: String, default: 'queuing' })
  status: TournamentStatus;

  @Prop({ required: true })
  size: number;

  @Prop({ type: [MongooseSchema.Types.Mixed], default: [] })
  slots: TournamentSlot[];

  @Prop({ type: [MongooseSchema.Types.Mixed], default: [] })
  matches: TournamentMatch[];

  @Prop({ type: [MongooseSchema.Types.Mixed], default: [] })
  prizes: TournamentPrize[];

  @Prop({ default: null, type: Date })
  startedAt: Date | null;

  @Prop({ default: null, type: Date })
  completedAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

export const TournamentSchema = SchemaFactory.createForClass(TournamentEntity);

TournamentSchema.index({ status: 1 });
TournamentSchema.index({ 'slots.playerId': 1 });
