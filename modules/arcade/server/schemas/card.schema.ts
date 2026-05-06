import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type CardDocument = CardEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class CardEntity {
  @Prop({ required: true, unique: true, index: true })
  cardId: string;

  @Prop({ required: true })
  name: string;

  @Prop({ default: null })
  nickname: string | null;

  @Prop({ required: true })
  imageUrl: string;

  @Prop({ default: null })
  thumbnailUrl: string | null;

  @Prop({ required: true, min: 1 })
  starRating: number;

  @Prop({ default: null, index: true })
  category: string | null;

  @Prop({ type: MongooseSchema.Types.Mixed, required: true })
  stats: Record<string, number | string>;

  @Prop({ type: MongooseSchema.Types.Mixed, default: {} })
  metadata: Record<string, string | number | boolean>;

  createdAt: Date;
  updatedAt: Date;
}

export const CardSchema = SchemaFactory.createForClass(CardEntity);
