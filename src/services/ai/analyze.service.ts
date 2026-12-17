import { env } from "../../config/env.js";
import { getAnthropic } from "../../config/anthropic.js";
import { analysisResultSchema } from "../../validators/analysis.validator.js";
import type { AnalysisResult, CV, TargetField } from "../../types/cv.js";
import { logWarn } from "../../utils/logger.js";
import { buildMockAnalysis } from "./mock.js";
import { ANALYSIS_SYSTEM } from "./prompts.js";

function parseJson(raw: string) {
  const firstBrace = raw.indexOf("{");
  const lastBrace = raw.lastIndexOf("}");
  const json =
    firstBrace >= 0 && lastBrace > firstBrace
      ? raw.slice(firstBrace, lastBrace + 1)
      : raw;
  return JSON.parse(json);
}

export async function analyzeCv(
  cv: CV,
  field: TargetField,
  jobDescription: string,
): Promise<{ analysis: AnalysisResult; mode: string }> {
  if (env.AI_MODE === "mock") {
    return { analysis: buildMockAnalysis(cv, field), mode: "mock" };
  }

  try {
    const client = getAnthropic();
    const response = await client.messages.create({
      model: env.ANTHROPIC_MODEL,
      max_tokens: 5000,
      system: ANALYSIS_SYSTEM,
      messages: [
        {
          role: "user",
          content: `<data>\n${JSON.stringify(
            {
              cv,
              bidang: {
                slug: field.slug,
                nama: field.nama,
                kataKunci: field.kataKunci,
                gaya: field.gaya,
              },
              deskripsiLowongan: jobDescription.slice(0, 8000),
            },
            null,
            2,
          )}\n</data>\n\nKembalikan JSON valid saja.`,
        },
      ],
    });

    const raw = response.content
      .filter((block) => block.type === "text")
      .map((block) => (block.type === "text" ? block.text : ""))
      .join("\n");

    const analysis = analysisResultSchema.parse(parseJson(raw));
    return { analysis: analysis as AnalysisResult, mode: "anthropic" };
  } catch (error) {
    logWarn("Analisis AI gagal, memakai mock fallback", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    return {
      analysis: buildMockAnalysis(cv, field),
      mode: "mock-fallback",
    };
  }
}
