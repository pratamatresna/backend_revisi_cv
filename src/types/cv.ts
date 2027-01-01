export type Rekomendasi =
  | "pertahankan"
  | "tulis-ulang"
  | "turunkan-prioritas"
  | "buang";

export type Keputusan =
  | "belum"
  | "terima-revisi"
  | "pakai-asli"
  | "buang";

export interface Poin {
  id: string;
  teksAsli: string;
  teksRevisi?: string;
  rekomendasi?: Rekomendasi;
  keputusan: Keputusan;
  skorRelevansi?: number;
  alasan?: string;
}

export interface CVHeader {
  nama: string;
  foto?: string;
  kontak: string;
  email: string;
  linkedin?: string;
  portofolio?: string;
  domisili: string;
}

export interface Pendidikan {
  id: string;
  gelar: string;
  tahun: string;
  institusi?: string;
  bidang?: string;
  poin: Poin[];
}

export interface PengalamanKerja {
  id: string;
  jabatan: string;
  perusahaan: string;
  lokasi: string;
  mulai: string;
  selesai: string;
  poin: Poin[];
}

export interface PengalamanOrganisasi {
  id: string;
  peran: string;
  organisasi: string;
  mulai: string;
  selesai: string;
  deskripsi?: string;
  poin: Poin[];
}

export interface Keahlian {
  bahasa: string[];
  software: string[];
  portofolio?: string;
  lainnya: string[];
}

export interface CV {
  bahasa?: "id" | "en";
  urutanBagian?: SectionKey[];
  header: CVHeader;
  profil: string;
  profilRevisi?: string;
  profilKeputusan?: Keputusan;
  profilSkor?: number;
  profilAlasan?: string;
  pendidikan: Pendidikan[];
  pengalamanKerja: PengalamanKerja[];
  pengalamanOrganisasi: PengalamanOrganisasi[];
  keahlian: Keahlian;
}

export interface TargetField {
  _id?: string;
  slug: string;
  nama: string;
  kataKunci: string[];
  bagianUtama: string[];
  urutanBagian: string[];
  gaya: string;
  isActive?: boolean;
}

export type SectionKey =
  | "profil"
  | "pendidikan"
  | "pengalamanKerja"
  | "pengalamanOrganisasi"
  | "keahlian";

export type PointSection = Exclude<SectionKey, "profil" | "keahlian">;

export type RewriteTarget =
  | { kind: "profile" }
  | {
      kind: "point";
      section: PointSection;
      entryId: string;
      pointId: string;
    };

export interface PointAnalysis {
  section: PointSection;
  entryId: string;
  pointId: string;
  skorRelevansi: number;
  rekomendasi: Rekomendasi;
  alasan: string;
}

export interface AnalysisResult {
  skorBagian: { section: string; skor: number }[];
  profil: {
    skor: number;
    rekomendasi: Rekomendasi;
    alasan: string;
  };
  poin: PointAnalysis[];
  keahlian: {
    urutan: string[];
    saranBaru: string[];
  };
}

export interface GuardrailResult {
  ok: boolean;
  violations: string[];
}
