import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ContestStatus } from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type ContestDocument = ContestEntity & Document;

const CONTEST_STATUSES: ContestStatus[] = [
  'upcoming',
  'open',
  'locked',
  'live',
  'completed',
  'settled',
];

@Schema(BASE_SCHEMA_OPTIONS)
export class ContestEntity {
  @Prop({ required: true, index: true })
  externalEventId: string;

  @Prop({ required: true })
  title: string;

  @Prop({ default: '' })
  description: string;

  @Prop({ required: true })
  entryFee: number;

  @Prop({ required: true })
  prizePool: number;

  @Prop({ required: true })
  maxEntries: number;

  @Prop({ default: 0 })
  entryCount: number;

  @Prop({ required: true, enum: CONTEST_STATUSES, default: 'upcoming' })
  status: ContestStatus;

  @Prop({ required: true, type: Date })
  lockTime: Date;

  @Prop({ required: true, type: Date })
  eventStartTime: Date;

  createdAt: Date;
  updatedAt: Date;
}

export const ContestSchema = SchemaFactory.createForClass(ContestEntity);

ContestSchema.index({ status: 1 });
ContestSchema.index({ eventStartTime: 1 });
