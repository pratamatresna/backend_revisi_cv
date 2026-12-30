import { env } from "../../config/env.js";
import { compactAnalysisSchema } from "../../validators/analysis.validator.js";
import type {
  AnalysisResult,
  CV,
  PointAnalysis,
  TargetField,
} from "../../types/cv.js";
import { logWarn } from "../../utils/logger.js";
import { cacheGet, cacheKey, cacheSet } from "./cache.js";
import { buildMockAnalysis, clamp, recommendationFor } from "./mock.js";
import { collectPointRefs } from "./points.js";
import { getLlmConfig, llmLabel, llmText } from "./llm.js";
import { ANALYSIS_SYSTEM } from "./prompts.js";
import { detectLanguage, resolveCvLanguage } from "../../utils/language.js";

function parseJson(raw: string) {
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  const json =
    firstBrace >= 0 && lastBrace > firstBrace
      ? raw.slice(firstBrace, lastBrace + 1)
      : raw;
  return JSON.parse(json);
}

const CONFIDENT_LOW = 34;
const CONFIDENT_HIGH = 75;

function recomputeSectionScores(points: PointAnalysis[]) {
  const sections = [
    "pendidikan",
    "pengalamanKerja",
    "pengalamanOrganisasi",
  ] as const;
  return sections.map((section) => {
    const scores = points
      .filter((point) => point.section === section)
      .map((point) => point.skorRelevansi);
    const average =
      scores.length > 0
        ? scores.reduce((total, value) => total + value, 0) / scores.length
        : 0;
    return { section, skor: clamp(average, 0, 100) };
  });
}

export async function analyzeCv(
  cv: CV,
  field: TargetField,
  jobDescription: string,
): Promise<{ analysis: AnalysisResult; mode: string }> {
  const local = buildMockAnalysis(cv, field, jobDescription);
  const config = getLlmConfig();
  const cvLang = resolveCvLanguage(cv);
  const matchesCvLanguage = (reason: string) =>
    !reason || detectLanguage(reason) === cvLang;

  if (!config) {
    return {
      analysis: local,
      mode: env.AI_MODE === "mock" ? "mock" : "heuristic",
    };
  }

  // Pra-skor lokal: poin yang jelas kuat/lemah tidak dikirim ke LLM.
  // Hanya poin ambigu yang membutuhkan penilaian model.
  const localById = new Map(
    local.poin.map((point) => [point.pointId, point]),
  );
  const refs = collectPointRefs(cv);
  const ambiguous = refs.filter((ref) => {
    const score = localById.get(ref.pointId)?.skorRelevansi ?? 50;
    return score > CONFIDENT_LOW && score < CONFIDENT_HIGH;
  });
  const profileAmbiguous =
    local.profil.skor > CONFIDENT_LOW && local.profil.skor < CONFIDENT_HIGH;
  const allSkills = [...cv.keahlian.software, ...cv.keahlian.lainnya];

  const payload = {
    bidang: {
      nama: field.nama,
      kataKunci: field.kataKunci.slice(0, 12),
      gaya: field.gaya.slice(0, 160),
    },
    lowongan: jobDescription.slice(0, 1400),
    ...(profileAmbiguous
      ? {
          profil: {
            teks: cv.profil.slice(0, 600),
            skorLokal: local.profil.skor,
          },
        }
      : {}),
    poin: ambiguous.slice(0, 40).map((ref) => ({
      id: ref.pointId,
      teks: ref.text.slice(0, 300),
      skorLokal: localById.get(ref.pointId)?.skorRelevansi ?? 50,
    })),
    keahlian: allSkills.slice(0, 24),
  };

  const key = cacheKey(
    "analyze",
    llmLabel(config),
    field.slug,
    field.nama,
    field.kataKunci.join("|"),
    jobDescription,
    JSON.stringify(payload),
  );
  const cached = cacheGet<AnalysisResult>(key);
  if (cached) return { analysis: structuredClone(cached), mode: "cache" };

  try {
    const raw = await llmText(config, {
      system: ANALYSIS_SYSTEM,
      user: `<data>\n${JSON.stringify(payload)}\n</data>\n\nKembalikan JSON valid saja.`,
      maxTokens: 1800,
      temperature: 0.1,
    });

    const compact = compactAnalysisSchema.parse(parseJson(raw));
    const llmPoints = new Map(
      compact.poin.map((item) => [item.id, item]),
    );

    const mergedPoints: PointAnalysis[] = local.poin.map((point) => {
      const update = llmPoints.get(point.pointId);
      if (!update) return point;
      const score = clamp(update.skor, 0, 100);
      const reason = update.alasan.trim();
      return {
        ...point,
        skorRelevansi: score,
        rekomendasi: update.rekomendasi ?? recommendationFor(score),
        alasan:
          reason && matchesCvLanguage(reason) ? reason : point.alasan,
      };
    });

    // Bila LLM tidak mengembalikan poin ambigu tertentu, tetap gunakan skor lokal.
    const merged: AnalysisResult = {
      skorBagian: recomputeSectionScores(mergedPoints),
      profil:
        compact.profil && profileAmbiguous
          ? {
              skor: clamp(compact.profil.skor, 0, 100),
              rekomendasi: compact.profil.rekomendasi,
              alasan: matchesCvLanguage(compact.profil.alasan.trim())
                ? compact.profil.alasan.trim() || local.profil.alasan
                : local.profil.alasan,
            }
          : local.profil,
      poin: mergedPoints,
      keahlian: {
        urutan:
          compact.keahlian?.urutan?.length
            ? compact.keahlian.urutan
            : local.keahlian.urutan,
        saranBaru:
          compact.keahlian?.saranBaru?.length
            ? compact.keahlian.saranBaru.slice(0, 4)
            : local.keahlian.saranBaru,
      },
    };

    cacheSet(key, merged);
    return { analysis: merged, mode: config.provider };
  } catch (error) {
    logWarn("Analisis AI gagal, memakai penilaian lokal", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    return { analysis: local, mode: "mock-fallback" };
  }
}
