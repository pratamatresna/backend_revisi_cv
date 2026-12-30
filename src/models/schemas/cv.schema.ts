import { Schema } from "mongoose";
import { PoinSchema } from "./poin.schema.js";

const HeaderSchema = new Schema(
  {
    nama: { type: String, default: "" },
    foto: { type: String },
    kontak: { type: String, default: "" },
    email: { type: String, default: "" },
    linkedin: { type: String },
    portofolio: { type: String },
    domisili: { type: String, default: "" },
  },
  { _id: false },
);

const PendidikanSchema = new Schema(
  {
    id: { type: String, required: true },
    gelar: { type: String, default: "" },
    tahun: { type: String, default: "" },
    institusi: { type: String },
    bidang: { type: String },
    poin: { type: [PoinSchema], default: [] },
  },
  { _id: false },
);

const PengalamanKerjaSchema = new Schema(
  {
    id: { type: String, required: true },
    jabatan: { type: String, default: "" },
    perusahaan: { type: String, default: "" },
    lokasi: { type: String, default: "" },
    mulai: { type: String, default: "" },
    selesai: { type: String, default: "" },
    poin: { type: [PoinSchema], default: [] },
  },
  { _id: false },
);

const PengalamanOrganisasiSchema = new Schema(
  {
    id: { type: String, required: true },
    peran: { type: String, default: "" },
    organisasi: { type: String, default: "" },
    mulai: { type: String, default: "" },
    selesai: { type: String, default: "" },
    deskripsi: { type: String },
    poin: { type: [PoinSchema], default: [] },
  },
  { _id: false },
);

const KeahlianSchema = new Schema(
  {
    bahasa: { type: [String], default: [] },
    software: { type: [String], default: [] },
    portofolio: { type: String },
    lainnya: { type: [String], default: [] },
  },
  { _id: false },
);

export const CvSchema = new Schema(
  {
    bahasa: { type: String, enum: ["id", "en"] },
    header: { type: HeaderSchema, required: true },
    profil: { type: String, default: "" },
    profilRevisi: { type: String },
    profilKeputusan: {
      type: String,
      enum: ["belum", "terima-revisi", "pakai-asli", "buang"],
      default: "belum",
    },
    profilSkor: { type: Number, min: 0, max: 100 },
    profilAlasan: { type: String },
    pendidikan: { type: [PendidikanSchema], default: [] },
    pengalamanKerja: { type: [PengalamanKerjaSchema], default: [] },
    pengalamanOrganisasi: { type: [PengalamanOrganisasiSchema], default: [] },
    keahlian: { type: KeahlianSchema, required: true },
  },
  { _id: false },
);
