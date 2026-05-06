import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type UserDocument = User & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class User {
  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, unique: true, trim: true })
  username: string;

  @Prop({ default: null })
  passwordHash: string | null;

  @Prop({ default: null, sparse: true, unique: true })
  appleId: string | null;

  @Prop({ default: null, sparse: true, unique: true })
  googleId: string | null;

  @Prop({ default: false })
  isGuest: boolean;

  @Prop({ default: null })
  refreshTokenHash: string | null;

  @Prop({ default: null })
  lastLoginAt: Date | null;

  @Prop({ default: null })
  resetCode: string | null;

  @Prop({ default: null })
  resetCodeExpiresAt: Date | null;

  @Prop({ type: [String], default: [] })
  disabledCardIds: string[];

  @Prop({ default: 0 })
  xp: number;

  @Prop({ default: 0 })
  coins: number;

  @Prop({ default: 0 })
  totalMatches: number;

  @Prop({ default: 0 })
  wins: number;

  @Prop({ default: 0 })
  losses: number;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  gameData: Record<string, any>;

  @Prop({ default: null })
  avatarId: string | null;

  createdAt: Date;
  updatedAt: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);
