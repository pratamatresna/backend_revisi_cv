import { env } from "../../config/env.js";
import { getAnthropic } from "../../config/anthropic.js";
import type {
  CV,
  GuardrailResult,
  RewriteTarget,
  TargetField,
} from "../../types/cv.js";
import { sleep } from "../../utils/sse.js";
import { checkGuardrail } from "./guardrail.service.js";
import { mockRewriteText } from "./mock.js";
import { findTargetText } from "./points.js";
import { REWRITE_SYSTEM } from "./prompts.js";

export type RewriteChunk =
  | { type: "delta"; text: string }
  | { type: "done"; text: string; guardrail: GuardrailResult };

export async function* streamRewrite(input: {
  cv: CV;
  field: TargetField;
  jobDescription: string;
  target: RewriteTarget;
  signal?: AbortSignal;
}): AsyncGenerator<RewriteChunk> {
  const { cv, field, jobDescription, target, signal } = input;
  const { text, label } = findTargetText(cv, target);

  if (env.AI_MODE === "mock") {
    const rewritten = mockRewriteText(cv, field, target);

    for (const chunk of rewritten.split(/(\s+)/)) {
      if (signal?.aborted) {
        throw Object.assign(new Error("Stream dibatalkan"), {
          name: "AbortError",
        });
      }
      await sleep(18);
      if (chunk) yield { type: "delta", text: chunk };
    }

    yield {
      type: "done",
      text: rewritten,
      guardrail: checkGuardrail(text, rewritten),
    };
    return;
  }

  const client = getAnthropic();
  const stream = client.messages.stream(
    {
      model: env.ANTHROPIC_MODEL,
      max_tokens: 500,
      system: REWRITE_SYSTEM,
      messages: [
        {
          role: "user",
          content: `<data>\n${JSON.stringify(
            {
              bidang: {
                nama: field.nama,
                kataKunci: field.kataKunci,
                gaya: field.gaya,
              },
              deskripsiLowongan: jobDescription.slice(0, 4000),
              konteks: label,
              teksAsli: text,
            },
            null,
            2,
          )}\n</data>\n\nTulis ulang teksAsli untuk bidang di atas. Balas teks revisinya saja.`,
        },
      ],
    },
    { signal },
  );

  let full = "";

  for await (const event of stream) {
    if (
      event.type === "content_block_delta" &&
      event.delta.type === "text_delta"
    ) {
      full += event.delta.text;
      yield { type: "delta", text: event.delta.text };
    }
  }

  const finalText = full.trim();
  yield {
    type: "done",
    text: finalText,
    guardrail: checkGuardrail(text, finalText),
  };
}
