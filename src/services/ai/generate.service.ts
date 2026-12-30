import { logWarn } from "../../utils/logger.js";
import type {
  CV,
  Pendidikan,
  PengalamanKerja,
  PengalamanOrganisasi,
  Poin,
} from "../../types/cv.js";
import { cacheGet, cacheKey, cacheSet } from "./cache.js";
import { heuristicExtract } from "./heuristicExtract.js";
import { normalizeText } from "./heuristic.js";
import { getLlmConfig, llmLabel, llmText } from "./llm.js";
import { GENERATE_SYSTEM } from "./prompts.js";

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

const SOFT_SKILL_RULES: { label: string; pattern: RegExp }[] = [
  { label: "Disiplin", pattern: /\bdisiplin\b/i },
  { label: "Jujur", pattern: /\bjujur\b/i },
  { label: "Tanggung Jawab", pattern: /\b(?:ber)?tanggung\s*jawab\b/i },
  {
    label: "Kerja Sama Tim",
    pattern:
      /\b(kerja\s*sama\s*tim|bekerja\s+(?:secara\s+)?(?:individu\s+maupun\s+)?(?:dalam\s+)?tim|dalam\s+tim|teamwork)\b/i,
  },
  { label: "Komunikasi", pattern: /\bkomunikasi\b/i },
  { label: "Adaptif", pattern: /\b(adaptasi|beradaptasi|adaptif)\b/i },
  {
    label: "Kemauan Belajar",
    pattern:
      /\b(kemauan\s+(?:kuat\s+)?(?:untuk\s+)?belajar|belajar\s+hal\s+baru|mengembangkan\s+(?:kemampuan|diri))\b/i,
  },
  {
    label: "Etos Kerja Tinggi",
    pattern:
      /\b(semangat\s+kerja\s+tinggi|bekerja\s+keras|etos\s+kerja|menerima\s+tantangan)\b/i,
  },
  {
    label: "Mandiri",
    pattern: /\b(mandiri|bekerja\s+secara\s+individu)\b/i,
  },
  { label: "Komitmen", pattern: /\bkomitmen\b/i },
  { label: "Kepemimpinan", pattern: /\b(kepemimpinan|memimpin)\b/i },
  { label: "Manajemen Waktu", pattern: /\b(manajemen\s+waktu|time\s+management)\b/i },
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

function detectEducation(text: string): {
  gelar: string;
  institusi?: string;
} | null {
  const level = text.match(
    /\b(?:lulusan|pendidikan|jenjang|tamat(?:an)?|studi)\s+(SMA|SMK|MA|D3|D4|S1|S2|S3)\b/i,
  );
  const standalone = text.match(/\b(SMA|SMK|MA|SLTA)\b/i);
  const gelarRaw = level?.[1] ?? standalone?.[1];
  if (!gelarRaw) return null;

  const gelar = gelarRaw.toUpperCase() === "SLTA" ? "SMA" : gelarRaw.toUpperCase();
  const institution = text.match(
    /\b(Universitas|Institut|Politeknik|Sekolah Tinggi|Akademi)\s+([A-Z][\p{L}.'-]*(?:\s+[A-Z][\p{L}.'-]*)*)/u,
  );
  const institusi = institution
    ? `${institution[1]} ${institution[2]}`.trim()
    : undefined;
  return { gelar, institusi };
}

function detectSkills(text: string): {
  bahasa: string[];
  software: string[];
  lainnya: string[];
} {
  const bahasa: string[] = [];
  if (/\b(bahasa\s+indonesia|indonesian)\b/i.test(text)) {
    bahasa.push("Bahasa Indonesia");
  }
  if (/\b(bahasa\s+inggris|english)\b/i.test(text)) {
    bahasa.push("Bahasa Inggris");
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
    if (rule.pattern.test(text)) lainnya.push(rule.label);
  }

  return { bahasa, software, lainnya };
}

function extractProfileFromDescription(description: string, nama: string) {
  const lines = description
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const headingRe = /^(profil(?:\s+singkat)?|profile|ringkasan(?:\s+profil)?|summary|tentang saya|deskripsi diri)$/i;
  const contactRe = /^(kontak|contact|phone|telepon|telp|hp|whatsapp|email|e-mail|linkedin|portofolio|portfolio|domisili|alamat|lokasi)\s*[:：]/i;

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

export function buildFallbackCv(description: string, photo?: string): CV {
  const text = description.trim();
  const cv = heuristicExtract({ text, photo });

  if (!cv.profil.trim()) {
    cv.profil = extractProfileFromDescription(text, cv.header.nama);
  }

  if (cv.pendidikan.length === 0) {
    const education = detectEducation(text);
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

  const skills = detectSkills(text);
  pushUnique(cv.keahlian.bahasa, skills.bahasa);
  pushUnique(cv.keahlian.software, skills.software);
  pushUnique(cv.keahlian.lainnya, skills.lainnya);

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

  return {
    header: {
      nama: cleanText(headerRaw.nama ?? headerRaw.name),
      kontak: cleanText(headerRaw.kontak ?? headerRaw.phone ?? headerRaw.telepon),
      email: cleanText(headerRaw.email),
      linkedin: cleanText(headerRaw.linkedin) || undefined,
      portofolio: cleanText(headerRaw.portofolio ?? headerRaw.portfolio) || undefined,
      domisili: cleanText(headerRaw.domisili ?? headerRaw.lokasi),
    },
    profil: cleanText(obj.profil ?? obj.profile ?? obj.ringkasan ?? obj.summary),
    profilKeputusan: "belum",
    pendidikan,
    pengalamanKerja,
    pengalamanOrganisasi,
    keahlian: {
      bahasa: toList(skillRaw.bahasa),
      software: toList(skillRaw.software),
      portofolio: cleanText(skillRaw.portofolio ?? skillRaw.portfolio) || undefined,
      lainnya: toList(skillRaw.lainnya ?? skillRaw.softSkills ?? skillRaw.skills),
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
  const candidateWords = new Set(candidate.toLowerCase().match(/[a-z]{4,}/g) ?? []);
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
): CV {
  const cv = structuredClone(parsed);

  const parsedName = cv.header.nama.trim();
  const fallbackName = fallback.header.nama.trim();
  const looksLikeSample = /^raka\s+pratama$/i.test(parsedName);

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

  // Profil harus tetap setia pada deskripsi pengguna.
  if (!cv.profil.trim()) {
    cv.profil = fallback.profil;
  } else if (
    fallback.profil.length > 60 &&
    profileOverlap(fallback.profil, cv.profil) < 0.3
  ) {
    cv.profil = fallback.profil;
  }

  // Hanya terima entri yang benar-benar disebut di deskripsi pengguna.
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

  const groundedWork = cv.pengalamanKerja.filter((entry) =>
    anyMentioned(description, [entry.jabatan, entry.perusahaan, entry.lokasi]),
  );
  cv.pengalamanKerja =
    groundedWork.length > 0 ? groundedWork : fallback.pengalamanKerja;

  const groundedOrg = cv.pengalamanOrganisasi.filter((entry) =>
    anyMentioned(description, [entry.peran, entry.organisasi]),
  );
  cv.pengalamanOrganisasi =
    groundedOrg.length > 0 ? groundedOrg : fallback.pengalamanOrganisasi;

  // Keahlian juga harus berasal dari deskripsi atau hasil deteksi lokal.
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
  cv.keahlian.lainnya = groundSkills(
    cv.keahlian.lainnya,
    fallback.keahlian.lainnya,
  );
  if (!cv.keahlian.portofolio && fallback.keahlian.portofolio) {
    cv.keahlian.portofolio = fallback.keahlian.portofolio;
  }

  cv.profilKeputusan = "belum";
  return cv;
}

export async function generateCv(input: {
  description: string;
  photo?: string;
}): Promise<{ cv: CV; mode: string }> {
  const description = input.description.trim();
  const fallback = buildFallbackCv(description, input.photo);
  const config = getLlmConfig();

  if (!config) {
    return { cv: fallback, mode: "heuristic" };
  }

  const key = cacheKey("generate", llmLabel(config), description);
  const cached = cacheGet<CV>(key);
  if (cached) {
    const cv = structuredClone(cached);
    if (input.photo) cv.header.foto = input.photo;
    else delete cv.header.foto;
    return { cv, mode: "cache" };
  }

  try {
    const raw = await llmText(config, {
      system: GENERATE_SYSTEM,
      user: `<deskripsi>\n${description.slice(0, 8_000)}\n</deskripsi>\n\nKembalikan JSON valid saja.`,
      maxTokens: 2_500,
      temperature: 0.3,
    });

    const normalized = normalizeGeneratedCv(parseJson(raw));
    const grounded = groundGenerated(
      normalized,
      fallback,
      description,
      input.photo,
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
