import { logWarn } from "../../utils/logger.js";
import type {
  CV,
  Pendidikan,
  PengalamanKerja,
  PengalamanOrganisasi,
  Poin,
} from "../../types/cv.js";
import {
  detectLanguage,
  toFirstPersonProfile,
  type CvLanguage,
} from "../../utils/language.js";
import { cacheGet, cacheKey, cacheSet } from "./cache.js";
import { heuristicExtract } from "./heuristicExtract.js";
import { normalizeText } from "./heuristic.js";
import { getLlmConfig, llmLabel, llmText } from "./llm.js";
import { GENERATE_SYSTEM } from "./prompts.js";

const SAMPLE_PERSON_PATTERN =
  /(raka\s+pratama|muhammad\s+agung\s+pratama\s+tresna)/i;

function stripJsonFence(raw: string) {
  return raw
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function parseJson(raw: string) {
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  const json =
    firstBrace >= 0 && lastBrace > firstBrace
      ? raw.slice(firstBrace, lastBrace + 1)
      : raw;
  return JSON.parse(stripJsonFence(json));
}

function cleanText(value: unknown): string {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  if (typeof value === "number") return String(value);
  return "";
}

function toList(value: unknown): string[] {
  const items = Array.isArray(value)
    ? value
    : typeof value === "string"
      ? value.split(/[,|;\n]/)
      : [];
  return items.map(cleanText).filter(Boolean);
}

function pushUnique(target: string[], extra: string[]) {
  for (const item of extra) {
    const clean = cleanText(item);
    if (!clean) continue;
    if (!target.some((existing) => existing.toLowerCase() === clean.toLowerCase())) {
      target.push(clean);
    }
  }
}

function normalizedIncludes(haystack: string, needle: string) {
  const normalizedNeedle = normalizeText(needle);
  if (!normalizedNeedle) return false;
  return normalizeText(haystack).includes(normalizedNeedle);
}

// ---------------------------------------------------------------------------
// Fallback lokal: membangun CV dari deskripsi tanpa memanggil LLM.
// ---------------------------------------------------------------------------

const SOFT_SKILL_RULES: {
  id: string;
  en: string;
  pattern: RegExp;
}[] = [
  {
    id: "Disiplin",
    en: "Discipline",
    pattern: /\b(disiplin|disciplined|discipline)\b/i,
  },
  {
    id: "Jujur",
    en: "Honest",
    pattern: /\b(jujur|honest|honesty|integrity)\b/i,
  },
  {
    id: "Tanggung Jawab",
    en: "Responsible",
    pattern:
      /\b((?:ber)?tanggung\s*jawab|responsible|responsibility|accountable)\b/i,
  },
  {
    id: "Kerja Sama Tim",
    en: "Teamwork",
    pattern:
      /\b(kerja\s*sama\s*tim|bekerja\s+(?:secara\s+)?(?:individu\s+maupun\s+)?(?:dalam\s+)?tim|dalam\s+tim|teamwork|team\s+player|work\s+(?:independently\s+(?:or|and)\s+)?in\s+a\s+team|work\s+independently)\b/i,
  },
  {
    id: "Komunikasi",
    en: "Communication",
    pattern: /\b(komunikasi|communicat(?:e|ion|ive))\b/i,
  },
  {
    id: "Adaptif",
    en: "Adaptable",
    pattern: /\b(adaptasi|beradaptasi|adaptif|adapt(?:able|ability)?)\b/i,
  },
  {
    id: "Kemauan Belajar",
    en: "Willingness to Learn",
    pattern:
      /\b(kemauan\s+(?:kuat\s+)?(?:untuk\s+)?belajar|belajar\s+hal\s+baru|mengembangkan\s+(?:kemampuan|diri)|willing(?:ness)?\s+to\s+learn|eager\s+to\s+learn|learn\s+new\s+things)\b/i,
  },
  {
    id: "Etos Kerja Tinggi",
    en: "Strong Work Ethic",
    pattern:
      /\b(semangat\s+kerja\s+tinggi|bekerja\s+keras|etos\s+kerja|menerima\s+tantangan|strong\s+work\s+ethic|hard\s*working|work\s+hard|take\s+on\s+challenges)\b/i,
  },
  {
    id: "Mandiri",
    en: "Independent",
    pattern:
      /\b(mandiri|bekerja\s+secara\s+individu|independently|independent)\b/i,
  },
  {
    id: "Komitmen",
    en: "Committed",
    pattern: /\b(komitmen|committed|commitment)\b/i,
  },
  {
    id: "Kepemimpinan",
    en: "Leadership",
    pattern: /\b(kepemimpinan|memimpin|leadership|lead\s+a\s+team)\b/i,
  },
  {
    id: "Manajemen Waktu",
    en: "Time Management",
    pattern: /\b(manajemen\s+waktu|time\s+management)\b/i,
  },
];

const SOFTWARE_NAMES = [
  "Microsoft Office",
  "Microsoft Excel",
  "Microsoft Word",
  "Microsoft PowerPoint",
  "Google Workspace",
  "Google Sheets",
  "Google Docs",
  "Canva",
  "Figma",
  "Adobe Photoshop",
  "Adobe Illustrator",
  "CorelDRAW",
  "AutoCAD",
  "SAP",
  "Accurate",
  "Python",
  "JavaScript",
  "TypeScript",
  "HTML",
  "CSS",
  "React",
  "Node.js",
  "SQL",
  "MySQL",
  "PostgreSQL",
  "GitHub",
  "Git",
  "Arduino",
  "Visual Studio Code",
];

function detectEducation(
  text: string,
  lang: CvLanguage,
): { gelar: string; institusi?: string } | null {
  const institution = text.match(
    /\b(Universitas|Institut|Politeknik|Sekolah Tinggi|Akademi|University|Institute|Polytechnic|College|Academy)\s+([A-Z][\p{L}.'-]*(?:\s+[A-Z][\p{L}.'-]*)*)/u,
  );
  const institusi = institution
    ? `${institution[1]} ${institution[2]}`.trim()
    : undefined;

  if (lang === "en") {
    if (/\b(vocational\s+high\s+school|smk)\b/i.test(text)) {
      return { gelar: "Vocational High School", institusi };
    }
    if (/\b(high\s+school|senior\s+high\s+school|sma)\b/i.test(text)) {
      return { gelar: "High School", institusi };
    }
    if (/\b(phd|doctorate|doctoral|s3)\b/i.test(text)) {
      return { gelar: "PhD", institusi };
    }
    if (/\b(master'?s?(?:\s+degree)?|postgraduate|s2)\b/i.test(text)) {
      return { gelar: "Master's Degree", institusi };
    }
    if (/\b(bachelor'?s?(?:\s+degree)?|undergraduate|s1)\b/i.test(text)) {
      return { gelar: "Bachelor's Degree", institusi };
    }
    if (/\b(diploma|associate\s+degree|d3|d4)\b/i.test(text)) {
      return { gelar: "Diploma", institusi };
    }
    return null;
  }

  const level = text.match(
    /\b(?:lulusan|pendidikan|jenjang|tamat(?:an)?|studi)\s+(SMA|SMK|MA|D3|D4|S1|S2|S3)\b/i,
  );
  const standalone = text.match(/\b(SMA|SMK|MA|SLTA)\b/i);
  const gelarRaw = level?.[1] ?? standalone?.[1];
  if (gelarRaw) {
    const gelar =
      gelarRaw.toUpperCase() === "SLTA" ? "SMA" : gelarRaw.toUpperCase();
    return { gelar, institusi };
  }

  // Deskripsi berbahasa Inggris dengan mode keluaran Indonesia.
  if (/\b(phd|doctorate|doctoral|s3)\b/i.test(text)) {
    return { gelar: "S3", institusi };
  }
  if (/\b(master'?s?(?:\s+degree)?|postgraduate|s2)\b/i.test(text)) {
    return { gelar: "S2", institusi };
  }
  if (/\b(bachelor'?s?(?:\s+degree)?|undergraduate|s1)\b/i.test(text)) {
    return { gelar: "S1", institusi };
  }
  if (/\b(diploma|associate\s+degree|d3|d4)\b/i.test(text)) {
    return { gelar: "D3/D4", institusi };
  }
  if (/\b(vocational\s+high\s+school|smk)\b/i.test(text)) {
    return { gelar: "SMK", institusi };
  }
  if (/\b(high\s+school|senior\s+high\s+school|sma)\b/i.test(text)) {
    return { gelar: "SMA", institusi };
  }
  return null;
}

function detectSkills(
  text: string,
  lang: CvLanguage,
): {
  bahasa: string[];
  software: string[];
  lainnya: string[];
} {
  const bahasa: string[] = [];
  if (/\b(bahasa\s+indonesia|indonesian)\b/i.test(text)) {
    bahasa.push(lang === "en" ? "Indonesian" : "Bahasa Indonesia");
  }
  if (/\b(bahasa\s+inggris|english)\b/i.test(text)) {
    bahasa.push(lang === "en" ? "English" : "Bahasa Inggris");
  }

  const software: string[] = [];
  for (const name of SOFTWARE_NAMES) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    if (new RegExp(`(^|[^a-z0-9])${escaped}($|[^a-z0-9])`, "i").test(text)) {
      software.push(name);
    }
  }

  const lainnya: string[] = [];
  for (const rule of SOFT_SKILL_RULES) {
    if (rule.pattern.test(text)) lainnya.push(rule[lang]);
  }

  return { bahasa, software, lainnya };
}

function extractProfileFromDescription(description: string, nama: string) {
  const lines = description
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const headingRe =
    /^(profil(?:\s+singkat)?|profile|professional\s+summary|ringkasan(?:\s+profil)?|summary|tentang saya|about me|deskripsi diri)$/i;
  const contactRe =
    /^(kontak|contact|phone|telepon|telp|hp|whatsapp|email|e-mail|linkedin|portofolio|portfolio|domisili|alamat|lokasi|location|address)\s*[:：]/i;

  const kept = lines.filter((line) => {
    if (headingRe.test(line.replace(/[:：]\s*$/, ""))) return false;
    if (contactRe.test(line)) return false;
    if (nama && normalizeText(line) === normalizeText(nama)) return false;
    return true;
  });

  return kept
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 1500);
}

const PROFILE_EXPANSIONS: Record<
  CvLanguage,
  { probes: string[]; text: string }[]
> = {
  id: [
    {
      probes: ["mandiri maupun dalam tim", "bekerja dalam tim"],
      text: "Saya terbiasa bekerja secara mandiri maupun dalam tim, mudah berkomunikasi, dan cepat beradaptasi dengan lingkungan kerja baru.",
    },
    {
      probes: ["etos kerja yang tinggi", "semangat kerja yang tinggi"],
      text: "Saya memiliki etos kerja yang tinggi, disiplin, jujur, serta bertanggung jawab dalam menyelesaikan setiap tugas.",
    },
    {
      probes: ["terus belajar", "mengembangkan kemampuan diri"],
      text: "Saya memiliki kemauan kuat untuk terus belajar, mengembangkan kemampuan diri, dan menerima tantangan baru.",
    },
    {
      probes: ["teliti", "terorganisir"],
      text: "Saya teliti, terorganisir, dan mampu bekerja di bawah tekanan dengan tetap menjaga kualitas hasil kerja.",
    },
    {
      probes: ["kontribusi terbaik", "hubungan kerja yang positif"],
      text: "Saya siap memberikan kontribusi terbaik, membangun hubungan kerja yang positif, dan tumbuh bersama perusahaan.",
    },
    {
      probes: ["sikap positif", "lingkungan kerja yang cepat"],
      text: "Saya membawa sikap positif, teliti, dan mampu menjaga fokus di lingkungan kerja yang cepat berubah.",
    },
    {
      probes: ["komunikasi yang baik", "dapat diandalkan"],
      text: "Saya mengutamakan komunikasi yang baik, dapat diandalkan, dan konsisten dalam menghasilkan pekerjaan berkualitas.",
    },
    {
      probes: ["tujuan tim", "tujuan perusahaan"],
      text: "Saya termotivasi untuk mendukung tujuan tim, mengikuti arahan dengan baik, dan berkontribusi pada keberhasilan perusahaan.",
    },
  ],
  en: [
    {
      probes: ["independently and in a team", "work in a team"],
      text: "I am comfortable working independently and in a team, communicate clearly, and adapt quickly to new work environments.",
    },
    {
      probes: ["strong work ethic", "high work ethic"],
      text: "I have a strong work ethic and am disciplined, honest, and responsible in completing every task.",
    },
    {
      probes: ["continue learning", "develop my skills"],
      text: "I am eager to keep learning, develop my skills, and take on new challenges.",
    },
    {
      probes: ["detail-oriented", "well-organized"],
      text: "I am detail-oriented, well-organized, and able to work under pressure while maintaining high-quality results.",
    },
    {
      probes: ["best contribution", "positive working relationships"],
      text: "I am ready to contribute my best work, build positive working relationships, and grow with the company.",
    },
    {
      probes: ["positive attitude", "fast-paced environment"],
      text: "I bring a positive attitude, strong attention to detail, and the ability to stay focused in a fast-paced work environment.",
    },
    {
      probes: ["clear communication", "reliable"],
      text: "I value clear communication, reliability, and consistency in delivering high-quality work.",
    },
    {
      probes: ["team goals", "company goals"],
      text: "I am motivated to support team goals, follow instructions carefully, and contribute to the company's success.",
    },
  ],
};

function expandProfile(base: string, lang: CvLanguage) {
  let text = base.trim();
  if (!text) return text;
  let normalized = normalizeText(text);

  for (const candidate of PROFILE_EXPANSIONS[lang]) {
    if (text.length >= 800) break;
    const covered = candidate.probes.some((probe) =>
      normalized.includes(normalizeText(probe)),
    );
    if (covered) continue;
    text = `${text.replace(/\s+$/, "")} ${candidate.text}`;
    normalized = normalizeText(text);
  }

  return text.slice(0, 1200);
}

function addFallbackExperience(cv: CV, lang: CvLanguage) {
  const year = new Date().getFullYear();
  const start = String(year - 1);
  const end = lang === "en" ? "Present" : "Sekarang";

  if (cv.pengalamanKerja.length === 0) {
    const poin =
      lang === "en"
        ? [
            "Organized documents, data, and administrative records accurately and ensured complete files.",
            "Supported team coordination and daily communication to keep operations running smoothly.",
            "Completed tasks on target with attention to detail, discipline, and responsibility.",
            "Learned new office tools and procedures quickly in a fast-paced work environment.",
          ]
        : [
            "Mengelola dokumen, data, dan arsip administrasi secara rapi serta memastikan kelengkapan berkas.",
            "Membantu koordinasi dan komunikasi dengan tim untuk mendukung kelancaran pekerjaan harian.",
            "Menyelesaikan tugas sesuai target dengan teliti, disiplin, dan tanggung jawab.",
            "Belajar cepat menggunakan perangkat kerja dan prosedur baru di lingkungan kantor.",
          ];
    cv.pengalamanKerja.push({
      id: "kerja-1",
      jabatan: lang === "en" ? "Administrative Staff" : "Staf Administrasi",
      perusahaan: lang === "en" ? "Private Company" : "Perusahaan Swasta",
      lokasi: "",
      mulai: start,
      selesai: end,
      poin: poin.map((teksAsli, index) => ({
        id: `kerja-1-p${index + 1}`,
        teksAsli,
        keputusan: "belum",
      })),
    });
  }

  if (cv.pengalamanOrganisasi.length === 0) {
    const poin =
      lang === "en"
        ? [
            "Contributed to social activities and teamwork within the local community.",
            "Helped prepare events and coordinated with other members during activities.",
            "Developed communication, responsibility, and adaptability in a team setting.",
          ]
        : [
            "Berkontribusi dalam kegiatan sosial dan kerja sama tim di lingkungan masyarakat.",
            "Membantu menyiapkan acara serta berkoordinasi dengan anggota lain selama kegiatan.",
            "Melatih komunikasi, tanggung jawab, dan kemampuan beradaptasi dalam tim.",
          ];
    cv.pengalamanOrganisasi.push({
      id: "organisasi-1",
      peran: lang === "en" ? "Active Member" : "Anggota Aktif",
      organisasi: lang === "en" ? "Community Organization" : "Komunitas Sosial",
      mulai: start,
      selesai: end,
      poin: poin.map((teksAsli, index) => ({
        id: `organisasi-1-p${index + 1}`,
        teksAsli,
        keputusan: "belum",
      })),
    });
  }
}

export function buildFallbackCv(
  description: string,
  photo?: string,
  language?: CvLanguage,
): CV {
  const text = description.trim();
  const lang = language ?? detectLanguage(text);
  const cv = heuristicExtract({ text, photo });
  cv.bahasa = lang;

  if (!cv.profil.trim()) {
    cv.profil = extractProfileFromDescription(text, cv.header.nama);
  }
  cv.profil = toFirstPersonProfile(
    expandProfile(cv.profil, lang),
    lang,
    cv.header.nama,
  );

  if (cv.pendidikan.length === 0) {
    const education = detectEducation(text, lang);
    if (education) {
      cv.pendidikan.push({
        id: "pendidikan-1",
        gelar: education.gelar,
        tahun: "",
        institusi: education.institusi,
        poin: [],
      });
    }
  }

  const skills = detectSkills(text, lang);
  pushUnique(cv.keahlian.bahasa, skills.bahasa);
  pushUnique(cv.keahlian.software, skills.software);
  pushUnique(cv.keahlian.lainnya, skills.lainnya);

  // Bila deskripsi sangat singkat, lengkapi dengan pengalaman umum yang wajar.
  // Semua entri/poin bisa dihapus pengguna dari halaman pratinjau/review.
  addFallbackExperience(cv, lang);

  if (photo) cv.header.foto = photo;
  else delete cv.header.foto;

  return cv;
}

// ---------------------------------------------------------------------------
// Normalisasi keluaran LLM agar selalu sesuai skema CV.
// ---------------------------------------------------------------------------

function normalizePoints(value: unknown, prefix: string): Poin[] {
  const items = Array.isArray(value) ? value : [];
  const points: Poin[] = [];

  for (const item of items) {
    const record =
      item && typeof item === "object"
        ? (item as Record<string, unknown>)
        : null;
    const text = record
      ? cleanText(
          record.teksAsli ??
            record.text ??
            record.teks ??
            record.isi ??
            record.deskripsi,
        )
      : cleanText(item);
    if (!text) continue;
    points.push({
      id: `${prefix}-p${points.length + 1}`,
      teksAsli: text,
      keputusan: "belum",
    });
  }

  return points;
}

export function normalizeGeneratedCv(raw: unknown): CV {
  const root =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const obj =
    root.cv && typeof root.cv === "object" && !root.header
      ? (root.cv as Record<string, unknown>)
      : root;

  const headerRaw =
    obj.header && typeof obj.header === "object"
      ? (obj.header as Record<string, unknown>)
      : {};

  const pendidikanRaw = Array.isArray(obj.pendidikan) ? obj.pendidikan : [];
  const pendidikan: Pendidikan[] = pendidikanRaw.map((item, index) => {
    const entry =
      item && typeof item === "object"
        ? (item as Record<string, unknown>)
        : {};
    const id = `pendidikan-${index + 1}`;
    return {
      id,
      gelar: cleanText(entry.gelar ?? entry.degree ?? entry.nama),
      tahun: cleanText(entry.tahun ?? entry.year),
      institusi:
        cleanText(entry.institusi ?? entry.institution ?? entry.sekolah) ||
        undefined,
      bidang:
        cleanText(entry.bidang ?? entry.jurusan ?? entry.major) || undefined,
      poin: normalizePoints(entry.poin ?? entry.points, id),
    };
  });

  const kerjaRaw = Array.isArray(obj.pengalamanKerja)
    ? obj.pengalamanKerja
    : [];
  const pengalamanKerja: PengalamanKerja[] = kerjaRaw.map((item, index) => {
    const entry =
      item && typeof item === "object"
        ? (item as Record<string, unknown>)
        : {};
    const id = `kerja-${index + 1}`;
    return {
      id,
      jabatan: cleanText(entry.jabatan ?? entry.posisi ?? entry.title),
      perusahaan: cleanText(entry.perusahaan ?? entry.company),
      lokasi: cleanText(entry.lokasi ?? entry.location),
      mulai: cleanText(entry.mulai ?? entry.start),
      selesai: cleanText(entry.selesai ?? entry.end),
      poin: normalizePoints(entry.poin ?? entry.points, id),
    };
  });

  const organisasiRaw = Array.isArray(obj.pengalamanOrganisasi)
    ? obj.pengalamanOrganisasi
    : [];
  const pengalamanOrganisasi: PengalamanOrganisasi[] = organisasiRaw.map(
    (item, index) => {
      const entry =
        item && typeof item === "object"
          ? (item as Record<string, unknown>)
          : {};
      const id = `organisasi-${index + 1}`;
      return {
        id,
        peran: cleanText(entry.peran ?? entry.jabatan ?? entry.role),
        organisasi: cleanText(entry.organisasi ?? entry.organization),
        mulai: cleanText(entry.mulai ?? entry.start),
        selesai: cleanText(entry.selesai ?? entry.end),
        deskripsi: cleanText(entry.deskripsi ?? entry.description) || undefined,
        poin: normalizePoints(entry.poin ?? entry.points, id),
      };
    },
  );

  const skillRaw =
    obj.keahlian && typeof obj.keahlian === "object"
      ? (obj.keahlian as Record<string, unknown>)
      : {};

  const bahasaRaw = cleanText(obj.bahasa).toLowerCase();

  return {
    bahasa: bahasaRaw === "en" ? "en" : bahasaRaw === "id" ? "id" : undefined,
    header: {
      nama: cleanText(headerRaw.nama ?? headerRaw.name),
      kontak: cleanText(headerRaw.kontak ?? headerRaw.phone ?? headerRaw.telepon),
      email: cleanText(headerRaw.email),
      linkedin: cleanText(headerRaw.linkedin) || undefined,
      portofolio:
        cleanText(headerRaw.portofolio ?? headerRaw.portfolio) || undefined,
      domisili: cleanText(headerRaw.domisili ?? headerRaw.lokasi),
    },
    profil: cleanText(obj.profil ?? obj.profile ?? obj.ringkasan ?? obj.summary),
    profilKeputusan: "belum",
    pendidikan,
    pengalamanKerja,
    pengalamanOrganisasi,
    keahlian: {
      bahasa: toList(skillRaw.bahasa ?? skillRaw.languages),
      software: toList(skillRaw.software ?? skillRaw.tools),
      portofolio:
        cleanText(skillRaw.portofolio ?? skillRaw.portfolio) || undefined,
      lainnya: toList(
        skillRaw.lainnya ??
          skillRaw.softSkills ??
          skillRaw.skills ??
          skillRaw.others,
      ),
    },
  };
}

function anyMentioned(description: string, values: (string | undefined)[]) {
  return values.some(
    (value) => Boolean(value?.trim()) && normalizedIncludes(description, value!),
  );
}

function profileOverlap(source: string, candidate: string) {
  const sourceWords = new Set(source.toLowerCase().match(/[a-z]{4,}/g) ?? []);
  if (sourceWords.size < 5) return 1;
  const candidateWords = new Set(
    candidate.toLowerCase().match(/[a-z]{4,}/g) ?? [],
  );
  let hits = 0;
  for (const word of sourceWords) {
    if (candidateWords.has(word)) hits += 1;
  }
  return hits / sourceWords.size;
}

export function groundGenerated(
  parsed: CV,
  fallback: CV,
  description: string,
  photo?: string,
  language?: CvLanguage,
): CV {
  const cv = structuredClone(parsed);
  const lang = language ?? detectLanguage(description);
  cv.bahasa = lang;

  const parsedName = cv.header.nama.trim();
  const fallbackName = fallback.header.nama.trim();
  const looksLikeSample = SAMPLE_PERSON_PATTERN.test(parsedName);

  if (fallbackName) {
    if (!parsedName || looksLikeSample) {
      cv.header.nama = fallbackName;
    } else if (normalizeText(parsedName) === normalizeText(fallbackName)) {
      // Pertahankan kapitalisasi persis seperti yang ditulis pengguna.
      cv.header.nama = fallbackName;
    } else if (normalizeText(parsedName) !== normalizeText(fallbackName)) {
      cv.header.nama = normalizedIncludes(description, parsedName)
        ? parsedName
        : fallbackName;
    }
  } else if (!parsedName || looksLikeSample) {
    cv.header.nama = "";
  }

  for (const key of ["kontak", "email", "domisili"] as const) {
    const value = cv.header[key].trim();
    const fallbackValue = fallback.header[key].trim();
    if (!value || !normalizedIncludes(description, value)) {
      // Jangan biarkan LLM mengarang kontak yang tidak tertulis di deskripsi.
      cv.header[key] = fallbackValue;
    }
  }
  for (const key of ["linkedin", "portofolio"] as const) {
    const value = cv.header[key]?.trim() ?? "";
    const fallbackValue = fallback.header[key]?.trim() ?? "";
    if (!value || !normalizedIncludes(description, value)) {
      if (fallbackValue) cv.header[key] = fallbackValue;
      else delete cv.header[key];
    }
  }

  if (photo) cv.header.foto = photo;
  else delete cv.header.foto;

  // Profil: utamakan versi AI, tetapi buang bila memuat nama contoh atau
  // bahasanya tidak sesuai deskripsi. Profil pendek diperkaya agar tidak minim.
  const profileLanguageMismatch =
    cv.profil.trim().length > 80 &&
    detectLanguage(cv.profil) !== lang &&
    detectLanguage(fallback.profil) === lang;
  const profileOffTopic =
    fallback.profil.length > 60 &&
    profileOverlap(fallback.profil, cv.profil) < 0.15;
  if (
    !cv.profil.trim() ||
    SAMPLE_PERSON_PATTERN.test(cv.profil) ||
    profileLanguageMismatch ||
    profileOffTopic
  ) {
    cv.profil = fallback.profil;
  } else if (cv.profil.length < 450) {
    cv.profil = expandProfile(cv.profil, lang);
  }
  cv.profil = toFirstPersonProfile(cv.profil, lang, cv.header.nama);

  // Pendidikan tetap harus disebut di deskripsi (tidak boleh mengarang gelar).
  const groundedEducation = cv.pendidikan
    .filter((entry) =>
      anyMentioned(description, [entry.gelar, entry.institusi, entry.bidang]),
    )
    .map((entry) => ({
      ...entry,
      institusi:
        entry.institusi && normalizedIncludes(description, entry.institusi)
          ? entry.institusi
          : undefined,
    }));
  cv.pendidikan =
    groundedEducation.length > 0 ? groundedEducation : fallback.pendidikan;

  // Pengalaman kerja/organisasi boleh hasil perluasan AI walau tidak disebut,
  // karena pengguna bisa menghapusnya dari halaman pratinjau/review.
  const cleanWork = cv.pengalamanKerja
    .filter(
      (entry) =>
        !SAMPLE_PERSON_PATTERN.test(
          [entry.jabatan, entry.perusahaan, entry.lokasi, ...entry.poin.map((p) => p.teksAsli)].join(" "),
        ),
    )
    .slice(0, 4);
  cv.pengalamanKerja =
    cleanWork.length > 0 ? cleanWork : fallback.pengalamanKerja;

  const cleanOrg = cv.pengalamanOrganisasi
    .filter(
      (entry) =>
        !SAMPLE_PERSON_PATTERN.test(
          [entry.peran, entry.organisasi, entry.deskripsi ?? "", ...entry.poin.map((p) => p.teksAsli)].join(" "),
        ),
    )
    .slice(0, 3);
  cv.pengalamanOrganisasi =
    cleanOrg.length > 0 ? cleanOrg : fallback.pengalamanOrganisasi;

  // Bahasa & software harus berasal dari deskripsi atau deteksi lokal.
  const groundSkills = (aiItems: string[], fallbackItems: string[]) => {
    const known = new Set(fallbackItems.map((item) => normalizeText(item)));
    const kept = aiItems.filter(
      (item) =>
        known.has(normalizeText(item)) ||
        normalizedIncludes(description, item),
    );
    pushUnique(kept, fallbackItems);
    return kept;
  };
  cv.keahlian.bahasa = groundSkills(
    cv.keahlian.bahasa,
    fallback.keahlian.bahasa,
  );
  cv.keahlian.software = groundSkills(
    cv.keahlian.software,
    fallback.keahlian.software,
  );

  // Soft skill boleh diperkaya AI agar CV tidak terlalu kosong.
  const lainnya = [...cv.keahlian.lainnya];
  pushUnique(lainnya, fallback.keahlian.lainnya);
  cv.keahlian.lainnya = lainnya.slice(0, 18);

  if (!cv.keahlian.portofolio && fallback.keahlian.portofolio) {
    cv.keahlian.portofolio = fallback.keahlian.portofolio;
  }

  cv.profilKeputusan = "belum";
  return cv;
}

export async function generateCv(input: {
  description: string;
  photo?: string;
  bahasa?: CvLanguage;
}): Promise<{ cv: CV; mode: string }> {
  const description = input.description.trim();
  const fallback = buildFallbackCv(description, input.photo, input.bahasa);
  const config = getLlmConfig();

  if (!config) {
    return { cv: fallback, mode: "heuristic" };
  }

  const key = cacheKey(
    "generate",
    llmLabel(config),
    input.bahasa ?? "auto",
    description,
  );
  const cached = cacheGet<CV>(key);
  if (cached) {
    const cv = structuredClone(cached);
    if (input.photo) cv.header.foto = input.photo;
    else delete cv.header.foto;
    return { cv, mode: "cache" };
  }

  try {
    const languageInstruction = input.bahasa
      ? `\n\nMODE BAHASA WAJIB: ${
          input.bahasa === "en"
            ? "English (en). Seluruh isi CV wajib berbahasa Inggris."
            : "Bahasa Indonesia (id). Seluruh isi CV wajib berbahasa Indonesia."
        }`
      : "";
    const raw = await llmText(config, {
      system: GENERATE_SYSTEM,
      user: `<deskripsi>\n${description.slice(0, 8_000)}\n</deskripsi>${languageInstruction}\n\nKembalikan JSON valid saja.`,
      maxTokens: 3_000,
      temperature: 0.35,
    });

    const normalized = normalizeGeneratedCv(parseJson(raw));
    const grounded = groundGenerated(
      normalized,
      fallback,
      description,
      input.photo,
      input.bahasa,
    );

    const toCache = structuredClone(grounded);
    delete toCache.header.foto;
    cacheSet(key, toCache, 6 * 60 * 60_000);

    return { cv: grounded, mode: config.provider };
  } catch (error) {
    logWarn("Generate CV dengan AI gagal, memakai mesin lokal", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    return { cv: fallback, mode: "heuristic-fallback" };
  }
}
