import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Schema as MongooseSchema } from 'mongoose';
import { BASE_SCHEMA_OPTIONS } from '@card-game/server';

export type SquadDocument = SquadEntity & Document;

@Schema(BASE_SCHEMA_OPTIONS)
export class SquadEntity {
  @Prop({ required: true, unique: true, index: true })
  userId: string;

  @Prop({
    type: [{ type: MongooseSchema.Types.ObjectId, ref: 'OwnedCardEntity' }],
    default: [],
  })
  cardIds: string[];

  @Prop({ default: null })
  formatKey: string | null;

  @Prop({ default: 0 })
  squadRating: number;

  createdAt: Date;
  updatedAt: Date;
}

export const SquadSchema = SchemaFactory.createForClass(SquadEntity);
