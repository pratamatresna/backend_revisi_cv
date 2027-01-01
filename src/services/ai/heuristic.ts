import type {
  AnalysisResult,
  CV,
  PointAnalysis,
  Rekomendasi,
  RewriteTarget,
  TargetField,
} from "../../types/cv.js";
import { SAMPLE_CV } from "../../seed/sample-cv.js";
import {
  resolveCvLanguage,
  toFirstPersonProfile,
  type CvLanguage,
} from "../../utils/language.js";
import { collectPointRefs, findTargetText } from "./points.js";

const FIELD_TERMS: Record<string, string[]> = {
  "ui-ux": [
    "riset pengguna",
    "penelitian pengguna",
    "pengguna",
    "desain",
    "design",
    "wireframe",
    "prototipe",
    "prototype",
    "usability",
    "pengujian kegunaan",
    "figma",
    "antarmuka",
    "user experience",
    "pengalaman pengguna",
    "ui",
    "ux",
    "user flow",
    "design system",
    "aksesibel",
    "responsif",
  ],
  "it-support": [
    "troubleshooting",
    "perangkat keras",
    "hardware",
    "perangkat lunak",
    "software",
    "pemeliharaan",
    "maintenance",
    "dukungan teknis",
    "helpdesk",
    "jaringan",
    "network",
    "perbaikan",
    "instalasi",
    "pengguna",
    "server",
    "sistem",
  ],
  "web-developer": [
    "react",
    "javascript",
    "typescript",
    "node",
    "nodejs",
    "html",
    "css",
    "api",
    "frontend",
    "front-end",
    "backend",
    "pemrograman",
    "programming",
    "database",
    "git",
    "responsive",
  ],
  "data-ai": [
    "machine learning",
    "deep learning",
    "tensorflow",
    "pytorch",
    "keras",
    "data science",
    "python",
    "sql",
    "data",
    "model",
    "analisis data",
    "statistik",
    "pandas",
    "visualisasi",
    "prediksi",
  ],
  cybersecurity: [
    "keamanan",
    "security",
    "kerentanan",
    "vulnerability",
    "audit",
    "scanning",
    "risiko",
    "penetration testing",
    "pentest",
    "mitigasi",
    "jaringan",
    "siber",
    "cyber",
    "forensik",
    "enkripsi",
  ],
  pengajar: [
    "mengajar",
    "mengajar",
    "mahasiswa",
    "siswa",
    "materi",
    "kurikulum",
    "latihan",
    "mentoring",
    "evaluasi",
    "tutor",
    "pembelajaran",
    "kelas",
    "pendampingan",
    "python",
    "praktis",
  ],
  "admin-logistik": [
    "inventaris",
    "gudang",
    "stok",
    "stock",
    "logistik",
    "barang",
    "laporan",
    "administrasi",
    "pengiriman",
    "warehouse",
    "penerimaan",
    "pencatatan",
    "operasional",
    "distribusi",
    "penyimpanan",
  ],
  "it-planning": [
    "strategi",
    "roadmap",
    "peta jalan",
    "infrastruktur",
    "stakeholder",
    "pemangku kepentingan",
    "analisis kebutuhan",
    "master plan",
    "perencanaan",
    "arsitektur",
    "tata kelola",
    "inovasi digital",
    "konsultan",
  ],
};

const ACTION_VERBS = /\b(mengelola|mengembangkan|merancang|menganalisis|memimpin|membangun|melakukan|menyusun|memelihara|mengajar|membimbing|mengoptimalkan|membuat|membantu|berkolaborasi|mengevaluasi|mengawasi|mencatat)\b/i;

const STOPWORDS = new Set(
  [
    "dan",
    "atau",
    "yang",
    "untuk",
    "dengan",
    "dari",
    "pada",
    "dalam",
    "adalah",
    "akan",
    "juga",
    "serta",
    "sebagai",
    "oleh",
    "ini",
    "itu",
    "para",
    "tidak",
    "bisa",
    "dapat",
    "telah",
    "sudah",
    "masih",
    "lebih",
    "agar",
    "supaya",
    "kepada",
    "tentang",
    "secara",
    "melalui",
    "terhadap",
    "berbagai",
    "setiap",
    "antara",
    "the",
    "and",
    "with",
    "for",
    "from",
    "that",
    "this",
    "your",
    "you",
    "are",
    "our",
    "have",
    "has",
    "will",
    "can",
    "all",
    "any",
    "but",
    "not",
    "job",
    "kerja",
    "lowongan",
    "perusahaan",
    "kandidat",
    "posisi",
    "bidang",
    "memiliki",
    "mampu",
    "baik",
    "lain",
    "lainnya",
    "serta",
  ].map((word) => word.toLowerCase()),
);

export function normalizeText(text: string) {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function recommendationFor(score: number): Rekomendasi {
  if (score >= 75) return "pertahankan";
  if (score >= 45) return "tulis-ulang";
  if (score >= 32) return "turunkan-prioritas";
  return "buang";
}

export function jobTokens(jobDescription: string, limit = 32) {
  const counts = new Map<string, number>();

  for (const token of normalizeText(jobDescription).split(" ")) {
    if (token.length < 4 || STOPWORDS.has(token)) continue;
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([token]) => token);
}

export function scoreText(
  text: string,
  field: TargetField,
  extraTokens: string[] = [],
) {
  const normalized = normalizeText(text);
  if (!normalized) return 5;

  let score = 30;
  const terms = FIELD_TERMS[field.slug] ?? [];

  for (const keyword of field.kataKunci) {
    const normalizedKeyword = normalizeText(keyword);
    if (!normalizedKeyword) continue;
    if (normalized.includes(normalizedKeyword)) {
      score += 11 + Math.min(6, normalizedKeyword.split(" ").length * 2);
    }
  }

  for (const term of terms) {
    const normalizedTerm = normalizeText(term);
    if (normalizedTerm && normalized.includes(normalizedTerm)) score += 6;
  }

  if (extraTokens.length > 0) {
    const hits = extraTokens.filter((token) => normalized.includes(token)).length;
    score += Math.min(20, hits * 4);
  }

  if (ACTION_VERBS.test(text)) score += 2;
  if (/\d/.test(text)) score += 2;
  if (text.trim().length < 20) score -= 6;

  return clamp(score, 5, 98);
}

function reasonFor(score: number, field: TargetField, lang: CvLanguage) {
  if (lang === "en") {
    if (score >= 75) {
      return `Highly relevant to ${field.nama}; keywords and context are already strong.`;
    }
    if (score >= 45) {
      return `Relevant enough for ${field.nama}; strengthen the keywords and impact.`;
    }
    if (score >= 32) {
      return `Low relevance for ${field.nama}; place it after stronger experience.`;
    }
    return `Not relevant to ${field.nama}; removed to keep the CV concise.`;
  }
  if (score >= 75) {
    return `Sangat relevan dengan ${field.nama}; kata kunci dan konteksnya sudah kuat.`;
  }
  if (score >= 45) {
    return `Cukup relevan untuk ${field.nama}; perlu dipertegas kata kunci dan dampaknya.`;
  }
  if (score >= 32) {
    return `Relevansi rendah untuk ${field.nama}; sebaiknya setelah pengalaman yang lebih utama.`;
  }
  return `Kurang relevan untuk ${field.nama}; kandidat dibuang agar CV lebih ringkas.`;
}

export function buildMockAnalysis(
  cv: CV,
  field: TargetField,
  jobDescription = "",
): AnalysisResult {
  const tokens = jobTokens(jobDescription);
  const lang = resolveCvLanguage(cv);
  const refs = collectPointRefs(cv);
  const pointScores: PointAnalysis[] = [];

  const scoreEntries = (
    entries: { id: string; context: string; poin: { id: string; teksAsli: string }[] }[],
    section: PointAnalysis["section"],
  ) => {
    for (const entry of entries) {
      const entryScore = scoreText(
        [entry.context, ...entry.poin.map((point) => point.teksAsli)].join(" "),
        field,
        tokens,
      );

      for (const point of entry.poin) {
        const textScore = scoreText(point.teksAsli, field, tokens);
        const score = clamp(textScore * 0.7 + entryScore * 0.3, 8, 98);
        pointScores.push({
          section,
          entryId: entry.id,
          pointId: point.id,
          skorRelevansi: score,
          rekomendasi: recommendationFor(score),
          alasan: reasonFor(score, field, lang),
        });
      }
    }
  };

  scoreEntries(
    cv.pendidikan.map((entry) => ({
      id: entry.id,
      context: [entry.gelar, entry.institusi, entry.bidang].filter(Boolean).join(" "),
      poin: entry.poin,
    })),
    "pendidikan",
  );

  scoreEntries(
    cv.pengalamanKerja.map((entry) => ({
      id: entry.id,
      context: [entry.jabatan, entry.perusahaan, entry.lokasi]
        .filter(Boolean)
        .join(" "),
      poin: entry.poin,
    })),
    "pengalamanKerja",
  );

  scoreEntries(
    cv.pengalamanOrganisasi.map((entry) => ({
      id: entry.id,
      context: [entry.peran, entry.organisasi].filter(Boolean).join(" "),
      poin: entry.poin,
    })),
    "pengalamanOrganisasi",
  );

  const sectionNames = [
    "pendidikan",
    "pengalamanKerja",
    "pengalamanOrganisasi",
  ] as const;

  const skorBagian = sectionNames.map((section) => {
    const scores = pointScores
      .filter((point) => point.section === section)
      .map((point) => point.skorRelevansi);
    const average =
      scores.length > 0
        ? scores.reduce((total, value) => total + value, 0) / scores.length
        : 0;
    return { section, skor: clamp(average, 0, 100) };
  });

  const profileScore = clamp(
    scoreText(cv.profil, field, tokens) + 4,
    15,
    96,
  );

  const allSkills = [...cv.keahlian.software, ...cv.keahlian.lainnya];
  const sortedSkills = [...new Set(allSkills)].sort((a, b) => {
    return scoreText(b, field, tokens) - scoreText(a, field, tokens);
  });

  const skillText = normalizeText(allSkills.join(" "));
  const saranBaru = field.kataKunci
    .filter((keyword) => {
      const normalized = normalizeText(keyword);
      return (
        normalized.length > 3 &&
        !skillText.includes(normalized) &&
        normalized.split(" ").length <= 2
      );
    })
    .slice(0, 4);

  return {
    skorBagian,
    profil: {
      skor: profileScore,
      rekomendasi:
        profileScore >= 75 ? "pertahankan" : "tulis-ulang",
      alasan:
        lang === "en"
          ? profileScore >= 75
            ? `The profile already aligns with ${field.nama}.`
            : `The profile should be adjusted to the language and priorities of ${field.nama}.`
          : profileScore >= 75
            ? `Profil sudah selaras dengan ${field.nama}.`
            : `Profil perlu disesuaikan dengan bahasa dan prioritas ${field.nama}.`,
    },
    poin: pointScores.length
      ? pointScores
      : refs.map((ref) => ({
          section: ref.section,
          entryId: ref.entryId,
          pointId: ref.pointId,
          skorRelevansi: 40,
          rekomendasi: "turunkan-prioritas" as Rekomendasi,
          alasan: reasonFor(40, field, lang),
        })),
    keahlian: {
      urutan: sortedSkills,
      saranBaru,
    },
  };
}

function profileRewrite(cv: CV, field: TargetField) {
  const lang = resolveCvLanguage(cv);
  const titles = cv.pengalamanKerja
    .slice(0, 2)
    .map((entry) => entry.jabatan)
    .filter(Boolean);

  const core = cv.profil
    .split(/(?<=[.!?])\s+/)
    .slice(0, 3)
    .join(" ")
    .trim();

  let text =
    core ||
    (lang === "en"
      ? `I am a professional with experience as ${
          titles.join(" and ") || "a practitioner"
        }, ready to contribute to the target role.`
      : `Saya profesional dengan pengalaman sebagai ${
          titles.join(" dan ") || "praktisi"
        } yang siap berkontribusi untuk posisi ${field.nama}.`);

  const normalized = normalizeText(text);
  const hasKeyword = field.kataKunci.some((keyword) =>
    normalized.includes(normalizeText(keyword)),
  );

  if (!hasKeyword) {
    const focus = field.kataKunci.slice(0, 3).join(", ");
    text +=
      lang === "en"
        ? ` Focus on ${focus} to support the requirements of the target role.`
        : ` Fokus pada ${focus} untuk mendukung kebutuhan ${field.nama}.`;
  }

  return toFirstPersonProfile(
    text.slice(0, 600),
    lang,
    cv.header.nama,
  );
}

export function mockRewriteText(
  cv: CV,
  field: TargetField,
  target: RewriteTarget,
) {
  if (target.kind === "profile") {
    return profileRewrite(cv, field);
  }

  const lang = resolveCvLanguage(cv);
  const { text } = findTargetText(cv, target);
  const clean = text.replace(/\s+/g, " ").trim();
  const normalized = normalizeText(clean);

  const hasKeyword = field.kataKunci.some((keyword) =>
    normalized.includes(normalizeText(keyword)),
  );

  // Jangan menambah klaim baru. Bila poin sudah memuat kata kunci bidang,
  // biarkan teks asli (frontend akan menandainya "pakai asli").
  if (hasKeyword) return clean;

  const suffix =
    lang === "en"
      ? " to support the requirements of the target role"
      : ` untuk mendukung kebutuhan ${field.nama}`;
  if (clean.length + suffix.length <= 400) {
    return `${clean.replace(/[.!?]+$/, "")}${suffix}.`;
  }

  return clean.slice(0, 420);
}

export function getSampleCv(): CV {
  return structuredClone(SAMPLE_CV);
}
