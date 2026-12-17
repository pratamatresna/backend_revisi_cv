import type {
  CV,
  GuardrailResult,
  RewriteTarget,
  TargetField,
} from "../../types/cv.js";
import { logWarn } from "../../utils/logger.js";
import { sleep } from "../../utils/sse.js";
import { checkGuardrail } from "./guardrail.service.js";
import { getLlmConfig, llmStream } from "./llm.js";
import { mockRewriteText } from "./mock.js";
import { findTargetText } from "./points.js";
import { REWRITE_SYSTEM } from "./prompts.js";

export type RewriteChunk =
  | { type: "delta"; text: string }
  | { type: "done"; text: string; guardrail: GuardrailResult };

async function* localRewrite(
  text: string,
  rewritten: string,
  signal?: AbortSignal,
): AsyncGenerator<RewriteChunk> {
  for (const chunk of rewritten.split(/(\s+)/)) {
    if (signal?.aborted) {
      throw Object.assign(new Error("Stream dibatalkan"), {
        name: "AbortError",
      });
    }
    await sleep(8);
    if (chunk) yield { type: "delta", text: chunk };
  }

  yield {
    type: "done",
    text: rewritten,
    guardrail: checkGuardrail(text, rewritten),
  };
}

export async function* streamRewrite(input: {
  cv: CV;
  field: TargetField;
  jobDescription: string;
  target: RewriteTarget;
  signal?: AbortSignal;
}): AsyncGenerator<RewriteChunk> {
  const { cv, field, jobDescription, target, signal } = input;
  const { text, label } = findTargetText(cv, target);
  const config = getLlmConfig();

  if (!config) {
    yield* localRewrite(text, mockRewriteText(cv, field, target), signal);
    return;
  }

  const payload = {
    bidang: {
      nama: field.nama,
      kataKunci: field.kataKunci.slice(0, 12),
      gaya: field.gaya.slice(0, 120),
    },
    lowongan: jobDescription.slice(0, 1000),
    konteks: label,
    teksAsli: text,
  };

  let full = "";
  try {
    for await (const delta of llmStream(config, {
      system: REWRITE_SYSTEM,
      user: `<data>\n${JSON.stringify(payload)}\n</data>\n\nTulis ulang teksAsli untuk bidang di atas. Balas teks revisinya saja.`,
      maxTokens: 300,
      temperature: 0.35,
      signal,
    })) {
      if (signal?.aborted) {
        throw Object.assign(new Error("Stream dibatalkan"), {
          name: "AbortError",
        });
      }
      full += delta;
      yield { type: "delta", text: delta };
    }
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    logWarn("Rewrite AI gagal, memakai penulisan ulang lokal", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    yield* localRewrite(text, mockRewriteText(cv, field, target), signal);
    return;
  }

  const finalText = full.trim();
  yield {
    type: "done",
    text: finalText,
    guardrail: checkGuardrail(text, finalText),
  };
}
