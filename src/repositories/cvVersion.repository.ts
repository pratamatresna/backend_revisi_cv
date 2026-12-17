import { CvVersion } from "../models/CvVersion.js";
import type { CV, Keputusan, PointSection } from "../types/cv.js";

type CreateVersionInput = {
  ownerKey: string;
  masterId: string;
  bidangId: string;
  bidangNama: string;
  jobDescription: string;
  cv: CV;
  urutanBagian: string[];
  status: "draft" | "final";
};

export const cvVersionRepository = {
  create(input: CreateVersionInput) {
    return CvVersion.create(input);
  },

  findByOwner(ownerKey: string) {
    return CvVersion.find({ ownerKey })
      .sort({ updatedAt: -1 })
      .select("-cv")
      .lean();
  },

  findByIdForOwner(id: string, ownerKey: string) {
    return CvVersion.findOne({ _id: id, ownerKey }).lean();
  },

  updateFull(
    id: string,
    ownerKey: string,
    data: {
      cv?: CV;
      urutanBagian?: string[];
      jobDescription?: string;
      status?: "draft" | "final";
    },
  ) {
    return CvVersion.findOneAndUpdate(
      { _id: id, ownerKey },
      { $set: data },
      { new: true, runValidators: true },
    ).lean();
  },

  updatePointDecision(
    id: string,
    ownerKey: string,
    section: PointSection,
    entryId: string,
    pointId: string,
    keputusan: Keputusan,
    teksRevisi?: string,
  ) {
    const set: Record<string, unknown> = {
      [`cv.${section}.$[entry].poin.$[point].keputusan`]: keputusan,
    };

    if (teksRevisi !== undefined) {
      set[`cv.${section}.$[entry].poin.$[point].teksRevisi`] = teksRevisi;
    }

    return CvVersion.findOneAndUpdate(
      { _id: id, ownerKey },
      { $set: set },
      {
        new: true,
        runValidators: true,
        arrayFilters: [{ "entry.id": entryId }, { "point.id": pointId }],
      },
    ).lean();
  },

  updateProfileDecision(
    id: string,
    ownerKey: string,
    keputusan: Keputusan,
    teksRevisi?: string,
  ) {
    const set: Record<string, unknown> = {
      "cv.profilKeputusan": keputusan,
    };

    if (teksRevisi !== undefined) {
      set["cv.profilRevisi"] = teksRevisi;
    }

    return CvVersion.findOneAndUpdate(
      { _id: id, ownerKey },
      { $set: set },
      { new: true, runValidators: true },
    ).lean();
  },

  deleteByIdForOwner(id: string, ownerKey: string) {
    return CvVersion.deleteOne({ _id: id, ownerKey });
  },

  deleteAllByOwner(ownerKey: string) {
    return CvVersion.deleteMany({ ownerKey });
  },
};
