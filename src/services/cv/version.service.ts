import { cvMasterRepository } from "../../repositories/cvMaster.repository.js";
import { cvVersionRepository } from "../../repositories/cvVersion.repository.js";
import type { CV, Keputusan, PointSection } from "../../types/cv.js";
import { ApiError } from "../../utils/ApiError.js";

type VersionInput = {
  bidangId: string;
  bidangNama: string;
  jobDescription: string;
  cv: CV;
  urutanBagian: string[];
  status?: "draft" | "final";
};

function serializeVersion(doc: Record<string, unknown>) {
  return {
    ...doc,
    _id: String(doc._id),
    masterId: String(doc.masterId),
  };
}

export const versionService = {
  async create(ownerKey: string, input: VersionInput) {
    const master = await cvMasterRepository.findByOwner(ownerKey);
    if (!master) {
      throw new ApiError(
        400,
        "MASTER_NOT_FOUND",
        "Simpan CV master terlebih dahulu sebelum menyimpan versi.",
      );
    }

    const version = await cvVersionRepository.create({
      ownerKey,
      masterId: String(master._id),
      bidangId: input.bidangId,
      bidangNama: input.bidangNama,
      jobDescription: input.jobDescription,
      cv: input.cv,
      urutanBagian: input.urutanBagian,
      status: input.status ?? "draft",
    });

    return serializeVersion(version.toObject() as Record<string, unknown>);
  },

  async list(ownerKey: string) {
    const versions = await cvVersionRepository.findByOwner(ownerKey);
    return versions.map((version) =>
      serializeVersion(version as Record<string, unknown>),
    );
  },

  async get(ownerKey: string, id: string) {
    const version = await cvVersionRepository.findByIdForOwner(id, ownerKey);
    if (!version) {
      throw new ApiError(404, "VERSION_NOT_FOUND", "Versi CV tidak ditemukan.");
    }
    return serializeVersion(version as Record<string, unknown>);
  },

  async update(
    ownerKey: string,
    id: string,
    input:
      | {
          cv?: CV;
          urutanBagian?: string[];
          jobDescription?: string;
          status?: "draft" | "final";
        }
      | {
          pointUpdate: {
            section: PointSection;
            entryId: string;
            pointId: string;
            keputusan: Keputusan;
            teksRevisi?: string;
          };
        }
      | {
          profileUpdate: {
            keputusan: Keputusan;
            teksRevisi?: string;
          };
        },
  ) {
    let updated: Record<string, unknown> | null;

    if ("pointUpdate" in input) {
      const { section, entryId, pointId, keputusan, teksRevisi } =
        input.pointUpdate;
      updated = (await cvVersionRepository.updatePointDecision(
        id,
        ownerKey,
        section,
        entryId,
        pointId,
        keputusan,
        teksRevisi,
      )) as Record<string, unknown> | null;
    } else if ("profileUpdate" in input) {
      updated = (await cvVersionRepository.updateProfileDecision(
        id,
        ownerKey,
        input.profileUpdate.keputusan,
        input.profileUpdate.teksRevisi,
      )) as Record<string, unknown> | null;
    } else {
      updated = (await cvVersionRepository.updateFull(
        id,
        ownerKey,
        input,
      )) as Record<string, unknown> | null;
    }

    if (!updated) {
      throw new ApiError(404, "VERSION_NOT_FOUND", "Versi CV tidak ditemukan.");
    }

    return serializeVersion(updated);
  },

  async remove(ownerKey: string, id: string) {
    const result = await cvVersionRepository.deleteByIdForOwner(id, ownerKey);
    if (result.deletedCount === 0) {
      throw new ApiError(404, "VERSION_NOT_FOUND", "Versi CV tidak ditemukan.");
    }
    return { deleted: true };
  },

  async removeAll(ownerKey: string) {
    await Promise.all([
      cvMasterRepository.deleteByOwner(ownerKey),
      cvVersionRepository.deleteAllByOwner(ownerKey),
    ]);
    return { deleted: true };
  },
};
