import { Prop, Schema } from '@nestjs/mongoose';
import { Document } from 'mongoose';

/**
 * Base schema with common timestamp fields.
 * All game schemas should extend this.
 */
@Schema({ timestamps: true })
export class BaseDocument extends Document {
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Common schema options for all collections.
 */
export const BASE_SCHEMA_OPTIONS = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: (_doc: any, ret: any) => {
      ret.id = ret._id?.toString();
      delete ret._id;
      delete ret.__v;
      return ret;
    },
  },
};
