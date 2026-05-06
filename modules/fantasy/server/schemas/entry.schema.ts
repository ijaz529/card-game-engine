import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { FantasySelection } from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type EntryDocument = EntryEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class EntryEntity {
  @Prop({ required: true, index: true })
  contestId: string;

  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ type: [MongooseSchema.Types.Mixed], default: [] })
  selections: FantasySelection[];

  @Prop({ default: null })
  captainId: string | null;

  @Prop({ default: null })
  viceCaptainId: string | null;

  @Prop({ default: 0 })
  totalPoints: number;

  @Prop({ default: null })
  rank: number | null;

  @Prop({ default: null })
  prizeWon: number | null;

  createdAt: Date;
  updatedAt: Date;
}

export const EntrySchema = SchemaFactory.createForClass(EntryEntity);

EntrySchema.index({ contestId: 1, userId: 1 }, { unique: true });
EntrySchema.index({ contestId: 1, totalPoints: -1 });
