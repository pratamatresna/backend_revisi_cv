import { Schema, model } from "mongoose";
import { CvSchema } from "./schemas/cv.schema.js";

const CvVersionSchema = new Schema(
  {
    ownerKey: { type: String, required: true, index: true },
    masterId: { type: Schema.Types.ObjectId, ref: "CvMaster", required: true },
    bidangId: { type: String, required: true },
    bidangNama: { type: String, required: true },
    jobDescription: { type: String, default: "" },
    cv: { type: CvSchema, required: true },
    urutanBagian: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["draft", "final"],
      default: "draft",
    },
  },
  { timestamps: true },
);

CvVersionSchema.index({ ownerKey: 1, bidangId: 1 });
CvVersionSchema.index({ ownerKey: 1, updatedAt: -1 });

export const CvVersion = model("CvVersion", CvVersionSchema);
