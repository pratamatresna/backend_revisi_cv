import type { CV } from "../types/cv.js";

export type CvLanguage = "id" | "en";

const EN_WORDS = new Set([
  "the",
  "and",
  "with",
  "for",
  "from",
  "have",
  "has",
  "had",
  "my",
  "i",
  "am",
  "are",
  "is",
  "was",
  "were",
  "to",
  "of",
  "in",
  "on",
  "as",
  "by",
  "at",
  "a",
  "an",
  "that",
  "this",
  "will",
  "can",
  "able",
  "experience",
  "experienced",
  "skills",
  "skill",
  "education",
  "profile",
  "summary",
  "work",
  "team",
  "responsible",
  "strong",
  "graduate",
  "graduated",
  "school",
  "high",
  "university",
  "bachelor",
  "master",
  "management",
  "communication",
  "adapt",
  "adaptable",
  "learn",
  "learning",
  "hardworking",
  "honest",
  "disciplined",
  "discipline",
  "commitment",
  "committed",
  "company",
  "employee",
  "position",
  "role",
]);

const ID_WORDS = new Set([
  "dan",
  "yang",
  "saya",
  "di",
  "ke",
  "dari",
  "dengan",
  "untuk",
  "memiliki",
  "mampu",
  "bekerja",
  "secara",
  "dalam",
  "tim",
  "serta",
  "komitmen",
  "pekerjaan",
  "baik",
  "lulusan",
  "adalah",
  "pada",
  "sebagai",
  "atau",
  "ini",
  "itu",
  "merupakan",
  "semangat",
  "tinggi",
  "disiplin",
  "jujur",
  "tanggung",
  "jawab",
  "bertanggung",
  "kemauan",
  "belajar",
  "hal",
  "baru",
  "mengembangkan",
  "kemampuan",
  "diri",
  "beradaptasi",
  "lingkungan",
  "individu",
  "maupun",
  "arahan",
  "menyelesaikan",
  "keras",
  "menerima",
  "tantangan",
  "memberikan",
  "kontribusi",
  "perusahaan",
]);

function words(text: string) {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .match(/[a-z]+/g) ?? [];
}

/** Deteksi kasar bahasa teks: default Indonesia bila tidak ada sinyal kuat. */
export function detectLanguage(text: string): CvLanguage {
  const tokens = words(text);
  if (tokens.length === 0) return "id";

  let en = 0;
  let id = 0;
  for (const token of tokens) {
    if (EN_WORDS.has(token)) en += 1;
    if (ID_WORDS.has(token)) id += 1;
  }

  if (en === 0 && id === 0) return "id";
  return en > id ? "en" : "id";
}

export function resolveCvLanguage(cv: CV): CvLanguage {
  if (cv.bahasa === "en" || cv.bahasa === "id") return cv.bahasa;

  const sample = [
    cv.profil,
    cv.header.domisili,
    ...cv.pendidikan.flatMap((entry) => [
      entry.gelar,
      entry.institusi ?? "",
      entry.bidang ?? "",
      ...entry.poin.map((point) => point.teksAsli),
    ]),
    ...cv.pengalamanKerja.flatMap((entry) => [
      entry.jabatan,
      entry.perusahaan,
      ...entry.poin.map((point) => point.teksAsli),
    ]),
    ...cv.pengalamanOrganisasi.flatMap((entry) => [
      entry.peran,
      entry.organisasi,
      entry.deskripsi ?? "",
      ...entry.poin.map((point) => point.teksAsli),
    ]),
    ...cv.keahlian.bahasa,
    ...cv.keahlian.software,
    ...cv.keahlian.lainnya,
  ].join(" ");

  return detectLanguage(sample);
}

export const CV_LABELS = {
  id: {
    fullName: "Nama Lengkap",
    profile: "Profil",
    education: "Pendidikan",
    work: "Pengalaman Kerja",
    organization: "Pengalaman Organisasi",
    skills: "Keahlian",
    contact: "Kontak",
    email: "Email",
    linkedin: "LinkedIn",
    portfolio: "Portofolio",
    location: "Domisili",
    field: "Bidang",
    languages: "Bahasa",
    software: "Software",
    others: "Lainnya",
    sep: " : ",
  },
  en: {
    fullName: "Full Name",
    profile: "Profile",
    education: "Education",
    work: "Work Experience",
    organization: "Organizational Experience",
    skills: "Skills",
    contact: "Contact",
    email: "Email",
    linkedin: "LinkedIn",
    portfolio: "Portfolio",
    location: "Location",
    field: "Field",
    languages: "Languages",
    software: "Software",
    others: "Others",
    sep: ": ",
  },
} as const;

export type CvLabels = (typeof CV_LABELS)[CvLanguage];

export function labelsFor(language: CvLanguage): CvLabels {
  return CV_LABELS[language];
}
