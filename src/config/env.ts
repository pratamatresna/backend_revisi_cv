import "dotenv/config";
import { z } from "zod";

// Nilai AI_MODE tidak boleh membuat server gagal boot. Terima variasi penulisan
// dari dashboard Vercel (huruf besar, spasi, nama model, kosong) dan fallback ke
// mesin lokal bila tidak dikenali.
function normalizeAiMode(value: unknown) {
  if (typeof value !== "string") return "mock";
  const normalized = value
    .replace(/^["']+|["']+$/g, "")
    .trim()
    .toLowerCase();
  if (!normalized) return "mock";
  if (normalized.startsWith("gemini") || normalized === "google") {
    return "gemini";
  }
  if (normalized.startsWith("groq")) return "groq";
  if (normalized.startsWith("openrouter")) return "openrouter";
  if (normalized.startsWith("anthropic") || normalized.startsWith("claude")) {
    return "anthropic";
  }
  if (normalized === "heuristic") return "heuristic";
  return "mock";
}

const aiModeSchema = z.preprocess(
  normalizeAiMode,
  z
    .enum(["mock", "heuristic", "gemini", "groq", "openrouter", "anthropic"])
    .default("mock"),
);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI wajib diisi"),
  // mock/heuristic = mesin lokal tanpa API key; sisanya provider LLM.
  AI_MODE: aiModeSchema,
  AI_API_KEY: z.string().optional().default(""),
  AI_MODEL: z.string().optional().default(""),
  AI_BASE_URL: z.string().optional().default(""),
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  ANTHROPIC_MODEL: z.string().default("claude-sonnet-4-20250514"),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  MAX_UPLOAD_MB: z.coerce.number().default(4),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().default(40),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const fieldErrors = parsed.error.flatten().fieldErrors;
  console.error("Environment tidak valid:", JSON.stringify(fieldErrors));
  // Sebutkan nama variabel yang bermasalah tanpa membocorkan nilainya.
  throw new Error(
    `Environment tidak valid: ${Object.keys(fieldErrors).join(", ") || "cek konfigurasi"}`,
  );
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === "production";

function providerKey(mode: typeof env.AI_MODE) {
  if (mode === "gemini") {
    return (
      env.AI_API_KEY.trim() ||
      (process.env.GEMINI_API_KEY ?? "").trim() ||
      (process.env.GOOGLE_API_KEY ?? "").trim()
    );
  }
  if (mode === "groq") {
    return env.AI_API_KEY.trim() || (process.env.GROQ_API_KEY ?? "").trim();
  }
  if (mode === "openrouter") {
    return env.AI_API_KEY.trim() || (process.env.OPENROUTER_API_KEY ?? "").trim();

  }
  if (mode === "anthropic") {
    return env.AI_API_KEY.trim() || env.ANTHROPIC_API_KEY.trim();
  }
  return "";
}

export const llmReady =
  env.AI_MODE !== "mock" &&
  env.AI_MODE !== "heuristic" &&
  Boolean(providerKey(env.AI_MODE));

// Nama lama tetap diekspor agar konsumen health tidak perlu diubah sekaligus.
export const aiReady = llmReady;

export const allowedOrigins = env.CLIENT_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
