import { Schema } from "mongoose";

export const PoinSchema = new Schema(
  {
    id: { type: String, required: true },
    teksAsli: { type: String, required: true },
    teksRevisi: { type: String },
    rekomendasi: {
      type: String,
      enum: ["pertahankan", "tulis-ulang", "turunkan-prioritas", "buang"],
    },
    keputusan: {
      type: String,
      enum: ["belum", "terima-revisi", "pakai-asli", "buang"],
      default: "belum",
    },
    skorRelevansi: { type: Number, min: 0, max: 100 },
    alasan: { type: String },
  },
  { _id: false },
);
