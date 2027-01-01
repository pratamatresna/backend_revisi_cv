import { z } from "zod";

export const rekomendasiSchema = z.enum([
  "pertahankan",
  "tulis-ulang",
  "turunkan-prioritas",
  "buang",
]);

export const keputusanSchema = z.enum([
  "belum",
  "terima-revisi",
  "pakai-asli",
  "buang",
]);

export const poinSchema = z.object({
  id: z.string().min(1),
  teksAsli: z.string(),
  teksRevisi: z.string().optional(),
  rekomendasi: rekomendasiSchema.optional(),
  keputusan: keputusanSchema.default("belum"),
  skorRelevansi: z.number().min(0).max(100).optional(),
  alasan: z.string().optional(),
});

export const headerSchema = z.object({
  nama: z.string().default(""),
  foto: z.string().optional(),
  kontak: z.string().default(""),
  email: z.string().default(""),
  linkedin: z.string().optional(),
  portofolio: z.string().optional(),
  domisili: z.string().default(""),
});

export const pendidikanSchema = z.object({
  id: z.string().min(1),
  gelar: z.string().default(""),
  tahun: z.string().default(""),
  institusi: z.string().optional(),
  bidang: z.string().optional(),
  poin: z.array(poinSchema).default([]),
});

export const pengalamanKerjaSchema = z.object({
  id: z.string().min(1),
  jabatan: z.string().default(""),
  perusahaan: z.string().default(""),
  lokasi: z.string().default(""),
  mulai: z.string().default(""),
  selesai: z.string().default(""),
  poin: z.array(poinSchema).default([]),
});

export const pengalamanOrganisasiSchema = z.object({
  id: z.string().min(1),
  peran: z.string().default(""),
  organisasi: z.string().default(""),
  mulai: z.string().default(""),
  selesai: z.string().default(""),
  deskripsi: z.string().optional(),
  poin: z.array(poinSchema).default([]),
});

export const keahlianSchema = z.object({
  bahasa: z.array(z.string()).default([]),
  software: z.array(z.string()).default([]),
  portofolio: z.string().optional(),
  lainnya: z.array(z.string()).default([]),
});

export const sectionKeySchema = z.enum([
  "profil",
  "pendidikan",
  "pengalamanKerja",
  "pengalamanOrganisasi",
  "keahlian",
]);

export const cvSchema = z.object({
  bahasa: z.enum(["id", "en"]).optional(),
  urutanBagian: z.array(sectionKeySchema).max(5).optional(),
  header: headerSchema,
  profil: z.string().default(""),
  profilRevisi: z.string().optional(),
  profilKeputusan: keputusanSchema.default("belum"),
  profilSkor: z.number().min(0).max(100).optional(),
  profilAlasan: z.string().optional(),
  pendidikan: z.array(pendidikanSchema).default([]),
  pengalamanKerja: z.array(pengalamanKerjaSchema).default([]),
  pengalamanOrganisasi: z.array(pengalamanOrganisasiSchema).default([]),
  keahlian: keahlianSchema,
});

export const photoSchema = z
  .string()
  .max(3_000_000)
  .regex(/^data:image\/(png|jpe?g|gif|bmp);base64,/i, "Foto tidak valid");

export const parseSchema = z.object({
  text: z.string().min(1).max(200_000),
  filename: z.string().max(300).optional(),
  photo: photoSchema.optional(),
  bahasa: z.enum(["id", "en"]).optional(),
});

export const generateSchema = z.object({
  description: z.string().trim().min(10).max(20_000),
  photo: photoSchema.optional(),
  bahasa: z.enum(["id", "en"]).optional(),
});

export const masterSaveSchema = z.object({
  cv: cvSchema,
});

export const analyzeSchema = z.object({
  cv: cvSchema,
  fieldId: z.string().min(1),
  jobDescription: z.string().max(20_000).optional().default(""),
});

export const rewriteTargetSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("profile") }),
  z.object({
    kind: z.literal("point"),
    section: z.enum(["pendidikan", "pengalamanKerja", "pengalamanOrganisasi"]),
    entryId: z.string().min(1),
    pointId: z.string().min(1),
  }),
]);

export const rewriteSchema = z.object({
  cv: cvSchema,
  fieldId: z.string().min(1),
  jobDescription: z.string().max(20_000).optional().default(""),
  target: rewriteTargetSchema,
  instruction: z.string().trim().max(600).optional().default(""),
});

export const rewriteAllSchema = z.object({
  cv: cvSchema,
  fieldId: z.string().min(1),
  jobDescription: z.string().max(20_000).optional().default(""),
  instruction: z.string().trim().max(600).optional().default(""),
});

export const versionCreateSchema = z.object({
  bidangId: z.string().min(1),
  bidangNama: z.string().min(1),
  jobDescription: z.string().max(20_000).optional().default(""),
  cv: cvSchema,
  urutanBagian: z.array(z.string()).default([]),
  status: z.enum(["draft", "final"]).optional().default("draft"),
});

const fullVersionUpdateSchema = z.object({
  cv: cvSchema,
  urutanBagian: z.array(z.string()).optional(),
  jobDescription: z.string().max(20_000).optional(),
  status: z.enum(["draft", "final"]).optional(),
});

const pointVersionUpdateSchema = z.object({
  pointUpdate: z.object({
    section: z.enum(["pendidikan", "pengalamanKerja", "pengalamanOrganisasi"]),
    entryId: z.string().min(1),
    pointId: z.string().min(1),
    keputusan: keputusanSchema,
    teksRevisi: z.string().optional(),
  }),
});

const profileVersionUpdateSchema = z.object({
  profileUpdate: z.object({
    keputusan: keputusanSchema,
    teksRevisi: z.string().optional(),
  }),
});

export const versionUpdateSchema = z.union([
  fullVersionUpdateSchema,
  pointVersionUpdateSchema,
  profileVersionUpdateSchema,
]);

export const exportSchema = z.object({
  versionId: z.string().min(1),
});

export const versionIdParamSchema = z.object({
  id: z.string().min(1),
});
