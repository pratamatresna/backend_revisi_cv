import { Schema, model } from "mongoose";
import { CvSchema } from "./schemas/cv.schema.js";

const CvMasterSchema = new Schema(
  {
    ownerKey: { type: String, required: true, unique: true, index: true },
    cv: { type: CvSchema, required: true },
  },
  { timestamps: true },
);

export const CvMaster = model("CvMaster", CvMasterSchema);
