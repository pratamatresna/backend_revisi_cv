import { TargetField } from "../models/TargetField.js";
import type { TargetField as TargetFieldType } from "../types/cv.js";

export const targetFieldRepository = {
  listActive() {
    return TargetField.find({ isActive: true }).sort({ nama: 1 }).lean();
  },

  findBySlug(slug: string) {
    return TargetField.findOne({ slug, isActive: true }).lean();
  },

  async bulkUpsert(fields: TargetFieldType[]) {
    if (fields.length === 0) return;

    await TargetField.bulkWrite(
      fields.map((field) => ({
        updateOne: {
          filter: { slug: field.slug },
          update: { $set: field },
          upsert: true,
        },
      })),
    );
  },
};
