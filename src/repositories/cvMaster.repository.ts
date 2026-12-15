import { CvMaster } from "../models/CvMaster";
import type { CV } from "../types/cv";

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
