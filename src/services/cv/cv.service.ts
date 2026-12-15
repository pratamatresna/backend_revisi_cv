import { cvMasterRepository } from "../../repositories/cvMaster.repository";
import type { CV } from "../../types/cv";
import { ApiError } from "../../utils/ApiError";

export const cvService = {
  async getMaster(ownerKey: string) {
    const doc = await cvMasterRepository.findByOwner(ownerKey);
    return doc?.cv ?? null;
  },

  async saveMaster(ownerKey: string, cv: CV) {
    const doc = await cvMasterRepository.upsert(ownerKey, cv);
    if (!doc) {
      throw new ApiError(500, "MASTER_SAVE_FAILED", "Gagal menyimpan CV master.");
    }
    return doc.cv;
  },
};
