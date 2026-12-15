import { Schema, model } from "mongoose";

const TargetFieldSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    nama: { type: String, required: true },
    kataKunci: { type: [String], default: [] },
    bagianUtama: { type: [String], default: [] },
    urutanBagian: { type: [String], default: [] },
    gaya: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const TargetField = model("TargetField", TargetFieldSchema);
