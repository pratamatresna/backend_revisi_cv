import type {
  AnalysisResult,
  CV,
  RewriteTarget,
  TargetField,
} from "../../types/cv.js";
import { SAMPLE_CV } from "../../seed/sample-cv.js";
import { collectPointRefs, findTargetText } from "./points.js";

const FIELD_TERMS: Record<string, string[]> = {
  "ui-ux": [
    "riset pengguna",
    "wireframe",
    "prototipe",
    "usability",
    "desain",
    "figma",
    "antarmuka",
    "pengalaman pengguna",
  ],
  "it-support": [
    "troubleshooting",
    "perangkat keras",
    "perangkat lunak",
    "pemeliharaan",
    "dukungan teknis",
    "it support",
    "jaringan",
  ],
  "web-developer": [
    "react",
    "javascript",
    "node",
    "html",
    "css",
    "api",
    "frontend",
    "pemrograman",
  ],
  "data-ai": [
    "machine learning",
    "deep learning",
    "tensorflow",
    "pytorch",
    "data science",
    "python",
    "model",
    "data",
  ],
  cybersecurity: [
    "keamanan",
    "security",
    "kerentanan",
    "vulnerability",
    "audit",
    "scanning",
    "risiko",
  ],
  pengajar: [
    "mengajar",
    "mahasiswa",
    "siswa",
    "materi",
    "latihan",
    "mentoring",
    "evaluasi",
    "python",
  ],
  "admin-logistik": [
    "inventaris",
    "gudang",
    "stok",
    "logistik",
    "barang",
    "laporan",
    "administrasi",
    "pengiriman",
  ],
  "it-planning": [
    "strategi",
    "roadmap",
    "peta jalan",
    "infrastruktur",
    "stakeholder",
    "pemangku kepentingan",
    "analisis kebutuhan",
  ],
};

function clamp(value: number, min: number, max: number) {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function scoreText(text: string, field: TargetField) {
  const lower = text.toLowerCase();
  const keywordHits = field.kataKunci.filter((keyword) =>
    lower.includes(keyword.toLowerCase()),
  ).length;
  const termHits = (FIELD_TERMS[field.slug] ?? []).filter((term) =>
    lower.includes(term),
  ).length;

  return clamp(30 + keywordHits * 11 + termHits * 8, 18, 98);
}

function recommendationFor(score: number) {
  if (score >= 75) return "pertahankan" as const;
  if (score >= 55) return "tulis-ulang" as const;
  if (score >= 40) return "turunkan-prioritas" as const;
  return "buang" as const;
}

function reasonFor(score: number, field: TargetField) {
  if (score >= 75) {
    return `Sangat relevan dengan ${field.nama}; sudah memuat kata kunci dan konteks yang dicari.`;
  }
  if (score >= 55) {
    return `Cukup relevan untuk ${field.nama}, tetapi perlu dipertegas dengan kata kunci dan hasil yang lebih spesifik.`;
  }
  if (score >= 40) {
    return `Relevansinya rendah untuk ${field.nama}; sebaiknya diletakkan setelah pengalaman yang lebih utama.`;
  }
  return `Kurang relevan untuk ${field.nama}; kandidat untuk dibuang bila CV melebihi dua halaman.`;
}

export function buildMockAnalysis(cv: CV, field: TargetField): AnalysisResult {
  const refs = collectPointRefs(cv);
  const pointScores = refs.map((ref, index) => {
    const score = clamp(scoreText(ref.text, field) + (index % 3) - 1, 15, 98);
    return {
      section: ref.section,
      entryId: ref.entryId,
      pointId: ref.pointId,
      skorRelevansi: score,
      rekomendasi: recommendationFor(score),
      alasan: reasonFor(score, field),
    };
  });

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

  const profilScore = clamp(
    scoreText(cv.profil, field) + 8,
    20,
    96,
  );

  const allSkills = [...cv.keahlian.lainnya, ...cv.keahlian.software];
  const sortedSkills = [...new Set(allSkills)].sort((a, b) => {
    const aMatch = field.kataKunci.some((keyword) =>
      a.toLowerCase().includes(keyword.toLowerCase()),
    );
    const bMatch = field.kataKunci.some((keyword) =>
      b.toLowerCase().includes(keyword.toLowerCase()),
    );
    return Number(bMatch) - Number(aMatch);
  });

  const skillText = allSkills.join(" ").toLowerCase();
  const saranBaru = field.kataKunci
    .filter(
      (keyword) =>
        !skillText.includes(keyword.toLowerCase()) &&
        keyword.length > 3 &&
        keyword.split(" ").length <= 2,
    )
    .slice(0, 4);

  return {
    skorBagian,
    profil: {
      skor: profilScore,
      rekomendasi:
        profilScore >= 78 ? "pertahankan" : "tulis-ulang",
      alasan: `Profil perlu disesuaikan dengan bahasa dan prioritas ${field.nama}.`,
    },
    poin: pointScores,
    keahlian: {
      urutan: sortedSkills,
      saranBaru,
    },
  };
}

const FIELD_REWRITES: Record<
  string,
  { match: string; text: string }[]
> = {
  "ui-ux": [
    {
      match: "riset pengguna",
      text: "Melakukan riset pengguna dan usability testing untuk memetakan kebutuhan serta prioritas desain.",
    },
    {
      match: "wireframe",
      text: "Merancang wireframe dan prototipe antarmuka yang intuitif untuk mendukung alur kerja pengguna.",
    },
    {
      match: "responsif",
      text: "Mengoptimalkan pengalaman pengguna melalui desain responsif dan aksesibel di berbagai perangkat.",
    },
  ],
  "it-support": [
    {
      match: "pemeliharaan",
      text: "Memelihara perangkat keras dan lunak untuk menjaga keandalan operasional.",
    },
    {
      match: "troubleshooting",
      text: "Melakukan pemantauan, perawatan rutin, dan troubleshooting untuk meminimalkan gangguan perangkat.",
    },
    {
      match: "dukungan teknis",
      text: "Memberikan dukungan teknis yang responsif dan solutif kepada pengguna.",
    },
  ],
  "web-developer": [
    {
      match: "react js",
      text: "Mengembangkan materi dan proyek praktis dengan Python dan React JS untuk memperkuat keterampilan teknis.",
    },
    {
      match: "pemrograman",
      text: "Mengajar konsep dasar pemrograman dan membimbing penyelesaian masalah teknis secara terstruktur.",
    },
  ],
  "data-ai": [
    {
      match: "deep learning",
      text: "Menyusun dan mengajarkan materi deep learning menggunakan TensorFlow, Keras, dan PyTorch.",
    },
    {
      match: "machine learning",
      text: "Menerapkan konsep machine learning pada latihan dan proyek praktis mahasiswa.",
    },
  ],
  cybersecurity: [
    {
      match: "audit keamanan",
      text: "Berpartisipasi dalam audit keamanan kampus untuk memetakan potensi risiko pada infrastruktur IT.",
    },
    {
      match: "security scanning",
      text: "Melakukan security scanning dan analisis kerentanan untuk mendukung mitigasi risiko.",
    },
  ],
  pengajar: [
    {
      match: "mengajar",
      text: "Mengajar konsep dasar pemrograman melalui materi terstruktur dan latihan praktis.",
    },
    {
      match: "materi",
      text: "Menyusun materi ajar dan proyek praktis untuk memperkuat pemahaman mahasiswa.",
    },
  ],
  "admin-logistik": [
    {
      match: "inventaris",
      text: "Mengelola inventaris dan mencatat arus barang masuk dan keluar secara akurat.",
    },
    {
      match: "stok",
      text: "Mengawasi stok, pengiriman, dan penerimaan barang bersama tim logistik dan produksi.",
    },
    {
      match: "laporan gudang",
      text: "Menyusun laporan gudang harian, mingguan, dan bulanan untuk mendukung keputusan operasional.",
    },
  ],
  "it-planning": [
    {
      match: "strategi it",
      text: "Menyusun strategi IT jangka panjang dan peta jalan teknologi bersama pemangku kepentingan.",
    },
    {
      match: "pemangku kepentingan",
      text: "Berkolaborasi dengan pemangku kepentingan untuk analisis kebutuhan dan pemetaan infrastruktur.",
    },
  ],
};

function profileRewrite(cv: CV, field: TargetField) {
  const skills = cv.keahlian.lainnya.slice(0, 3).join(", ");
  return `Lulusan Teknik Komputer dengan pengalaman yang relevan untuk posisi ${field.nama}. Terbiasa bekerja dengan ${skills} serta menerjemahkan kebutuhan pengguna menjadi solusi yang terukur. Siap berkontribusi pada tim melalui ${field.gaya}.`;
}

export function mockRewriteText(
  cv: CV,
  field: TargetField,
  target: RewriteTarget,
) {
  if (target.kind === "profile") {
    return profileRewrite(cv, field);
  }

  const { text } = findTargetText(cv, target);
  const rules = FIELD_REWRITES[field.slug] ?? [];
  const lower = text.toLowerCase();
  const matched = rules.find((rule) => lower.includes(rule.match));

  if (matched) return matched.text;

  const cleaned = text.replace(/\.$/, "");
  return `${cleaned} dengan penekanan pada kebutuhan ${field.nama.toLowerCase()}.`;
}

export function getSampleCv(): CV {
  return structuredClone(SAMPLE_CV);
}
