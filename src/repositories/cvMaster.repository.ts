import { CvMaster } from "../models/CvMaster.js";
import type { CV } from "../types/cv.js";

export const cvMasterRepository = {
  findByOwner(ownerKey: string) {
    return CvMaster.findOne({ ownerKey }).lean();
  },

  upsert(ownerKey: string, cv: CV) {
    return CvMaster.findOneAndUpdate(
      { ownerKey },
      { $set: { cv } },
      { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
    ).lean();
  },

  deleteByOwner(ownerKey: string) {
    return CvMaster.deleteOne({ ownerKey });
  },
};
