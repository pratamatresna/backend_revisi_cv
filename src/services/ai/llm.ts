import Anthropic from "@anthropic-ai/sdk";
import { env } from "../../config/env.js";
import { ApiError } from "../../utils/ApiError.js";

export type LlmProvider = "gemini" | "groq" | "openrouter" | "anthropic";

export type LlmConfig = {
  provider: LlmProvider;
  apiKey: string;
  model: string;
  baseUrl: string;
};

const DEFAULTS: Record<
  LlmProvider,
  { model: string; baseUrl: string }
> = {
  gemini: {
    // Key format baru "AQ." tidak lagi dilayani model 2.5; pakai Flash-Lite
    // agar gratis, cepat, dan hemat token.
    model: "gemini-3.5-flash-lite",
    // Native Gemini REST API: mendukung key format baru "AQ." via x-goog-api-key.
    baseUrl: "https://generativelanguage.googleapis.com/v1beta",
  },
  groq: {
    model: "llama-3.3-70b-versatile",
    baseUrl: "https://api.groq.com/openai/v1",
  },
  openrouter: {
    model: "meta-llama/llama-3.3-70b-instruct:free",
    baseUrl: "https://openrouter.ai/api/v1",
  },
  anthropic: {
    model: env.ANTHROPIC_MODEL,
    baseUrl: "https://api.anthropic.com/v1",
  },
};

function resolveKey(provider: LlmProvider) {
  if (provider === "gemini") {
    return (
      env.AI_API_KEY.trim() ||
      (process.env.GEMINI_API_KEY ?? "").trim() ||
      (process.env.GOOGLE_API_KEY ?? "").trim()
    );
  }
  if (provider === "groq") {
    return env.AI_API_KEY.trim() || (process.env.GROQ_API_KEY ?? "").trim();
  }
  if (provider === "openrouter") {
    return (
      env.AI_API_KEY.trim() || (process.env.OPENROUTER_API_KEY ?? "").trim()
    );
  }
  return env.AI_API_KEY.trim() || env.ANTHROPIC_API_KEY.trim();
}

export function getLlmConfig(): LlmConfig | null {
  const mode = env.AI_MODE;
  if (mode === "mock" || mode === "heuristic") return null;

  const provider = mode as LlmProvider;
  const apiKey = resolveKey(provider);
  if (!apiKey) return null;

  const defaults = DEFAULTS[provider];
  return {
    provider,
    apiKey,
    model: env.AI_MODEL.trim() || defaults.model,
    baseUrl: (env.AI_BASE_URL.trim() || defaults.baseUrl).replace(/\/$/, ""),
  };
}

type ChatInput = {
  system: string;
  user: string;
  maxTokens: number;
  temperature?: number;
  signal?: AbortSignal;
};

function timeoutSignal(signal?: AbortSignal, ms = 30_000) {
  const timeout = AbortSignal.timeout(ms);
  if (!signal) return timeout;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([signal, timeout]);
  }
  return signal;
}

function anthropicClient(config: LlmConfig) {
  return new Anthropic({ apiKey: config.apiKey });
}

function joinTextBlocks(
  blocks: { type: string; text?: string }[],
) {
  return blocks
    .filter((block) => block.type === "text")
    .map((block) => block.text ?? "")
    .join("\n");
}

/** Gemini native dipakai kecuali AI_BASE_URL diarahkan ke endpoint /openai. */
function geminiNative(config: LlmConfig) {
  if (config.provider !== "gemini") return false;
  if (/\/openai\/?$/.test(config.baseUrl)) return false;
  return true;
}

function geminiPartsText(payload: {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
  }[];
}) {
  const parts = payload.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((part) => !part.thought && typeof part.text === "string")
    .map((part) => part.text ?? "")
    .join("");
}

async function geminiError(response: Response) {
  const body = await response.text().catch(() => "");
  throw new ApiError(
    502,
    "LLM_FAILED",
    `Provider AI menolak permintaan (${response.status}).`,
    body.slice(0, 300),
  );
}

export async function llmText(
  config: LlmConfig,
  input: ChatInput,
): Promise<string> {
  if (config.provider === "anthropic") {
    const client = anthropicClient(config);
    const response = await client.messages.create(
      {
        model: config.model,
        max_tokens: input.maxTokens,
        system: input.system,
        messages: [{ role: "user", content: input.user }],
      },
      { signal: timeoutSignal(input.signal) },
    );
    return joinTextBlocks(
      response.content as unknown as { type: string; text?: string }[],
    );
  }

  if (geminiNative(config)) {
    const response = await fetch(
      `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": config.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.system }] },
          contents: [{ role: "user", parts: [{ text: input.user }] }],
          generationConfig: {
            temperature: input.temperature ?? 0.2,
            maxOutputTokens: input.maxTokens,
          },
        }),
        signal: timeoutSignal(input.signal),
      },
    );

    if (!response.ok) await geminiError(response);

    const payload = (await response.json()) as {
      candidates?: {
        content?: { parts?: { text?: string; thought?: boolean }[] };
      }[];
    };
    return geminiPartsText(payload);
  }

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      temperature: input.temperature ?? 0.2,
      max_tokens: input.maxTokens,
      messages: [
        { role: "system", content: input.system },
        { role: "user", content: input.user },
      ],
    }),
    signal: timeoutSignal(input.signal),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new ApiError(
      502,
      "LLM_FAILED",
      `Provider AI menolak permintaan (${response.status}).`,
      body.slice(0, 300),
    );
  }

  const payload = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return payload.choices?.[0]?.message?.content ?? "";
}

export async function* llmStream(
  config: LlmConfig,
  input: ChatInput,
): AsyncGenerator<string> {
  if (config.provider === "anthropic") {
    const client = anthropicClient(config);
    const stream = client.messages.stream(
      {
        model: config.model,
        max_tokens: input.maxTokens,
        system: input.system,
        messages: [{ role: "user", content: input.user }],
      },
      { signal: timeoutSignal(input.signal, 45_000) },
    );

    for await (const event of stream) {
      if (
        event.type === "content_block_delta" &&
        event.delta.type === "text_delta"
      ) {
        yield event.delta.text;
      }
    }
    return;
  }

  if (geminiNative(config)) {
    const response = await fetch(
      `${config.baseUrl}/models/${encodeURIComponent(config.model)}:streamGenerateContent?alt=sse`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": config.apiKey,
          Accept: "text/event-stream",
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: input.system }] },
          contents: [{ role: "user", parts: [{ text: input.user }] }],
          generationConfig: {
            temperature: input.temperature ?? 0.4,
            maxOutputTokens: input.maxTokens,
          },
        }),
        signal: timeoutSignal(input.signal, 45_000),
      },
    );

    if (!response.ok || !response.body) {
      await geminiError(response);
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;

        try {
          const payload = JSON.parse(data) as Parameters<typeof geminiPartsText>[0];
          const text = geminiPartsText(payload);
          if (text) yield text;
        } catch {
          // Baris SSE parsial/keep-alive; abaikan.
        }
      }
    }
    return;
  }

  const response = await fetch(`${config.baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${config.apiKey}`,
      Accept: "text/event-stream",
    },
    body: JSON.stringify({
      model: config.model,
      temperature: input.temperature ?? 0.4,
      max_tokens: input.maxTokens,
      stream: true,
      messages: [
        { role: "system", content: input.system },
        { role: "user", content: input.user },
      ],
    }),
    signal: timeoutSignal(input.signal, 45_000),
  });

  if (!response.ok || !response.body) {
    const body = await response.text().catch(() => "");
    throw new ApiError(
      502,
      "LLM_FAILED",
      `Provider AI menolak permintaan (${response.status}).`,
      body.slice(0, 300),
    );
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const data = line.slice(5).trim();
      if (!data || data === "[DONE]") continue;

      try {
        const payload = JSON.parse(data) as {
          choices?: { delta?: { content?: string } }[];
        };
        const text = payload.choices?.[0]?.delta?.content;
        if (text) yield text;
      } catch {
        // Baris SSE parsial/keep-alive; abaikan.
      }
    }
  }
}

export function llmLabel(config: LlmConfig | null) {
  if (!config) return "heuristic";
  return `${config.provider}:${config.model}`;
}
