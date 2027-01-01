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

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function firstPersonCase(_match: string, prefix: string) {
  const isStart = !prefix || /(?:^|[.!?]\s*)$/.test(prefix);
  return `${prefix}${isStart ? "Saya" : "saya"}`;
}

/**
 * Pastikan teks profil selalu memakai sudut pandang orang pertama.
 * Mengubah penyebutan orang ketiga (dia/ia/beliau/nama/he/she/his/her)
 * menjadi "Saya" / "I" tanpa mengubah fakta.
 */
export function toFirstPersonProfile(
  input: string,
  language: CvLanguage,
  name?: string,
): string {
  let text = input.replace(/\s+/g, " ").trim();
  if (!text) return "";

  const cleanName = (name ?? "").trim();
  if (language === "en") {
    if (cleanName.length > 1) {
      const namePattern = new RegExp(escapeRegExp(cleanName), "gi");
      text = text
        .replace(
          new RegExp(
            `(^|[.!?]\\s+)${escapeRegExp(cleanName)}\\s+is\\b`,
            "gi",
          ),
          (_match, prefix: string) => `${prefix}I am`,
        )
        .replace(
          new RegExp(
            `(^|[.!?]\\s+)${escapeRegExp(cleanName)}\\s+has\\b`,
            "gi",
          ),
          (_match, prefix: string) => `${prefix}I have`,
        )
        .replace(
          new RegExp(
            `(^|[.!?]\\s+)${escapeRegExp(cleanName)}\\b`,
            "gi",
          ),
          (_match, prefix: string) => `${prefix}I`,
        )
        .replace(namePattern, "I");
    }

    text = text
      .replace(/\b(he|she)\s+isn't\b/gi, "I am not")
      .replace(/\b(he|she)\s+is\b/gi, "I am")
      .replace(/\b(he|she)\s+was\b/gi, "I was")
      .replace(/\b(he|she)\s+has\b/gi, "I have")
      .replace(/\b(he|she)\s+had\b/gi, "I had")
      .replace(/\b(he|she)\s+does\b/gi, "I do")
      .replace(/\b(he|she)\s+doesn't\b/gi, "I don't")
      .replace(/\b(he's|she's)\b/gi, "I'm")
      .replace(/\b(he|she)\b/gi, "I")
      .replace(/\b(his|her)\b/gi, "my")
      .replace(/\b(him)\b/gi, "me")
      .replace(/\b(himself|herself)\b/gi, "myself")
      .replace(/\b(the\s+candidate|this\s+candidate)\b/gi, "I")
      .replace(/\bI\s+is\b/g, "I am")
      .replace(/\bI\s+has\b/g, "I have");

    if (!/\b(i|i'm|i've|i'd|i'll|my|me|myself)\b/i.test(text)) {
      const lowerFirst = text.charAt(0).toLowerCase() + text.slice(1);
      text = `I am ${lowerFirst}`;
    }
    return text.replace(
      /(^|[.!?]\s+)(i|my|me|myself)\b/g,
      (_match, prefix: string, word: string) =>
        `${prefix}${word.charAt(0).toUpperCase()}${word.slice(1)}`,
    );
  }

  if (cleanName.length > 1) {
    const escaped = escapeRegExp(cleanName);
    text = text
      .replace(
        new RegExp(`(^|[.!?]\\s+)${escaped}\\b`, "gi"),
        (_match, prefix: string) => `${prefix}Saya`,
      )
      .replace(new RegExp(`\\b${escaped}\\b`, "gi"), "saya");
  }

  text = text
    .replace(
      /(^|[.!?]\s+)(dia|ia|beliau)\b/gi,
      (_match, prefix: string) => firstPersonCase(_match, prefix),
    )
    .replace(/\b(dia|ia|beliau)\b/gi, "saya")
    .replace(/\bdirinya(\s+sendiri)?\b/gi, "diri saya$1")
    .replace(/\bnamanya\b/gi, "nama saya")
    .replace(/\b(kandidat ini|kandidat tersebut|orang ini)\b/gi, "saya")
    .replace(/\bSaya\b/g, "Saya");

  if (!/\b(saya|aku|kami)\b/i.test(text)) {
    const lowerFirst = text.charAt(0).toLowerCase() + text.slice(1);
    text = `Saya ${lowerFirst}`;
  }
  return text.replace(
    /(^|[.!?]\s+)(saya|aku|kami)\b/g,
    (_match, prefix: string, word: string) =>
      `${prefix}${word.charAt(0).toUpperCase()}${word.slice(1)}`,
  );
}
