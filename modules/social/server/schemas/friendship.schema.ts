import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { FriendRequestStatus } from '@card-game/core';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type FriendshipDocument = FriendshipEntity & Document;

const FRIEND_REQUEST_STATUSES: FriendRequestStatus[] = [
  'pending',
  'accepted',
  'declined',
  'cancelled',
];

@Schema(BASE_SCHEMA_OPTIONS)
export class FriendshipEntity {
  @Prop({ required: true, index: true })
  user1Id: string;

  @Prop({ required: true, index: true })
  user2Id: string;

  @Prop({ required: true, enum: FRIEND_REQUEST_STATUSES, default: 'pending' })
  status: FriendRequestStatus;

  @Prop({ required: true })
  initiatedBy: string;

  @Prop({ default: null, type: Date })
  respondedAt: Date | null;

  createdAt: Date;
  updatedAt: Date;
}

export const FriendshipSchema = SchemaFactory.createForClass(FriendshipEntity);

// Compound unique index — ensure only one friendship record per user pair
FriendshipSchema.index({ user1Id: 1, user2Id: 1 }, { unique: true });
FriendshipSchema.index({ status: 1 });
