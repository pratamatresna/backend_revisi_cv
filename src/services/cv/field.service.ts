import { targetFieldRepository } from "../../repositories/targetField.repository.js";
import { FIELD_SEED } from "../../seed/fields.seed.js";
import { ApiError } from "../../utils/ApiError.js";

const FIELD_ORDER = [
  "ui-ux",
  "it-support",
  "web-developer",
  "data-ai",
  "cybersecurity",
  "pengajar",
  "admin-logistik",
  "it-planning",
];

export const fieldService = {
  async list() {
    await targetFieldRepository.bulkUpsert(FIELD_SEED);
    const fields = await targetFieldRepository.listActive();
    return [...fields].sort(
      (a, b) =>
        FIELD_ORDER.indexOf(a.slug) - FIELD_ORDER.indexOf(b.slug),
    );
  },

  async getOrThrow(slug: string) {
    const field = await targetFieldRepository.findBySlug(slug);
    if (!field) {
      throw new ApiError(404, "FIELD_NOT_FOUND", "Bidang kerja tidak ditemukan.");
    }
    return field;
  },
};
