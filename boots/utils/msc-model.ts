import mongoose, { Schema, Document } from "mongoose";

const CategorizedValueSchema: Schema = new Schema({
  category: { type: String, required: false },
  value: { type: String, required: false },
  currency: { type: String, required: false },
  created_at: { type: String, required: false },
});

// Atualizando a interface formatOutput para aceitar Date
export interface formatOutputOutDocument {
  from?: string;
  to?: string;
  type: string;
  from_code: string;
  to_code: string;
  created_at?: Date | string;
  values?: Array<{
    category: string;
    value: string;
    currency: string;
    created_at: string;
  }>;
  value?: string;
  base_freight?: string;
  bunker?: number;
  isps?: number;
  user_email_boot?: string;
  eta?: Date | string | null;
  etd?: Date | string | null;
  transit_time?: string;
  waiting_bot?: boolean;
  user_id?: string;
  container_size?: string;
}

// Atualizando a interface formatOutput para aceitar Date
export interface formatOutput extends Document {
  from?: string;
  to?: string;
  type: string;
  from_code: string;
  to_code: string;
  created_at?: Date | string;
  values?: Array<{
    category: string;
    value: string;
    currency: string;
    created_at: string;
  }>;
  value?: string;
  base_freight?: string;
  bunker?: number;
  isps?: number;
  user_email_boot?: string;
  eta?: Date | string | null;
  etd?: Date | string | null;
  transit_time?: string;
  waiting_bot?: boolean;
  user_id: string;
  _id?: string;
  container_size?: string;
}

export interface CategorizedValue {
  category: string;
  value: string;
  currency: string;
  created_at: string;
}

const NewBootSchema: Schema = new Schema({
  from: { type: String, required: false },
  to: { type: String, required: false },
  type: { type: String, required: true },
  from_code: { type: String, required: true },
  to_code: { type: String, required: true },
  waiting_bot: { type: Boolean, required: true },
  created_at: { type: Date, required: true },
  values: { type: [CategorizedValueSchema], required: false },
  value: { type: String, required: false },
  base_freight: {
    type: String,
    required: false,
  },
  bunker: {
    type: Number,
    default: 0,
  },
  isps: {
    type: String,
    default: 0,
  },
  user_email_boot: { type: String, required: false },
  eta: { type: Date, required: false },
  etd: { type: Date, required: false },
  transit_time: { type: String, required: false },
  user_id: { type: String, required: true },
  container_size: { type: String, required: false },
});

export const NewBootModel = mongoose.model<formatOutput>(
  "new_boot",
  NewBootSchema
);
