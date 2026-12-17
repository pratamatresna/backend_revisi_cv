import { z } from "zod";
import { rekomendasiSchema } from "./cv.validator.js";

export const compactAnalysisSchema = z.object({
  poin: z
    .array(
      z.object({
        id: z.string(),
        skor: z.number().min(0).max(100),
        rekomendasi: rekomendasiSchema,
        alasan: z.string().default(""),
      }),
    )
    .default([]),
  profil: z
    .object({
      skor: z.number().min(0).max(100),
      rekomendasi: rekomendasiSchema,
      alasan: z.string().default(""),
    })
    .optional(),
  keahlian: z
    .object({
      urutan: z.array(z.string()).default([]),
      saranBaru: z.array(z.string()).default([]),
    })
    .optional(),
});

export const analysisResultSchema = z.object({
  skorBagian: z
    .array(
      z.object({
        section: z.string(),
        skor: z.number().min(0).max(100),
      }),
    )
    .default([]),
  profil: z.object({
    skor: z.number().min(0).max(100),
    rekomendasi: rekomendasiSchema,
    alasan: z.string().default(""),
  }),
  poin: z
    .array(
      z.object({
        section: z.enum([
          "pendidikan",
          "pengalamanKerja",
          "pengalamanOrganisasi",
        ]),
        entryId: z.string(),
        pointId: z.string(),
        skorRelevansi: z.number().min(0).max(100),
        rekomendasi: rekomendasiSchema,
        alasan: z.string().default(""),
      }),
    )
    .default([]),
  keahlian: z
    .object({
      urutan: z.array(z.string()).default([]),
      saranBaru: z.array(z.string()).default([]),
    })
    .default({ urutan: [], saranBaru: [] }),
});
