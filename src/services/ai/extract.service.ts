import { env } from "../../config/env.js";
import { getAnthropic } from "../../config/anthropic.js";
import { cvSchema } from "../../validators/cv.validator.js";
import type { CV } from "../../types/cv.js";
import { ApiError } from "../../utils/ApiError.js";
import { getSampleCv } from "./mock.js";
import { EXTRACT_SYSTEM } from "./prompts.js";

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

export async function extractCv(text: string): Promise<{
  cv: CV;
  mode: "mock" | "anthropic";
}> {
  if (env.AI_MODE === "mock") {
    return { cv: getSampleCv(), mode: "mock" };
  }

  const client = getAnthropic();
  let lastError: unknown;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await client.messages.create({
        model: env.ANTHROPIC_MODEL,
        max_tokens: 8000,
        system: EXTRACT_SYSTEM,
        messages: [
          {
            role: "user",
            content: `<cv_text>\n${text.slice(0, 120_000)}\n</cv_text>\n\n${
              attempt === 0
                ? "Kembalikan JSON valid saja."
                : "JSON sebelumnya tidak valid. Perbaiki dan kembalikan JSON valid saja."
            }`,
          },
        ],
      });

      const raw = response.content
        .filter((block) => block.type === "text")
        .map((block) => (block.type === "text" ? block.text : ""))
        .join("\n");

      const parsed = cvSchema.parse(parseJson(raw));
      return { cv: parsed as CV, mode: "anthropic" };
    } catch (error) {
      lastError = error;
    }
  }

  throw new ApiError(
    502,
    "EXTRACT_FAILED",
    "Gagal mengekstrak CV. Coba tempel teks CV secara manual.",
    lastError instanceof Error ? lastError.message : undefined,
  );
}
