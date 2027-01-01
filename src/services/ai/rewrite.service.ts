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
import {
  resolveCvLanguage,
  toFirstPersonProfile,
} from "../../utils/language.js";

export type RewriteChunk =
  | { type: "delta"; text: string }
  | { type: "done"; text: string; guardrail: GuardrailResult };

async function* localRewrite(
  text: string,
  rewritten: string,
  lang: "id" | "en",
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
    guardrail: checkGuardrail(text, rewritten, lang),
  };
}

export async function* streamRewrite(input: {
  cv: CV;
  field: TargetField;
  jobDescription: string;
  target: RewriteTarget;
  instruction?: string;
  signal?: AbortSignal;
}): AsyncGenerator<RewriteChunk> {
  const { cv, field, jobDescription, target, signal } = input;
  const { text, label } = findTargetText(cv, target);
  const config = getLlmConfig();
  const lang = resolveCvLanguage(cv);
  const instruction = input.instruction?.trim().slice(0, 600) ?? "";

  const localTextRaw = mockRewriteText(cv, field, target);
  const localText =
    target.kind === "profile"
      ? toFirstPersonProfile(localTextRaw, lang, cv.header.nama)
      : localTextRaw;

  if (!config) {
    yield* localRewrite(text, localText, lang, signal);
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
    jenis: target.kind,
    teksAsli: text,
    ...(instruction ? { permintaanPengguna: instruction } : {}),
  };

  let full = "";
  try {
    for await (const delta of llmStream(config, {
      system: REWRITE_SYSTEM,
      user: `<data>\n${JSON.stringify(payload)}\n</data>\n\nTulis ulang teksAsli untuk bidang di atas.${
        instruction
          ? `\nWAJIB ikuti permintaan pengguna: "${instruction}". Terapkan permintaan itu sepenuhnya selama tidak mengarang fakta/angka baru.`
          : ""
      } Balas teks revisinya saja.`,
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
    yield* localRewrite(text, localText, lang, signal);
    return;
  }

  const rawFinal = full.trim();
  const finalText =
    target.kind === "profile"
      ? toFirstPersonProfile(rawFinal, lang, cv.header.nama)
      : rawFinal;
  yield {
    type: "done",
    text: finalText,
    guardrail: checkGuardrail(text, finalText, lang),
  };
}
