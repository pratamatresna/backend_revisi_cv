import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().default(4000),
  MONGODB_URI: z.string().min(1, "MONGODB_URI wajib diisi"),
  ANTHROPIC_API_KEY: z.string().optional().default(""),
  AI_MODE: z.enum(["mock", "anthropic"]).default("mock"),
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
export const aiReady =
  env.AI_MODE === "anthropic" && Boolean(env.ANTHROPIC_API_KEY.trim());
export const allowedOrigins = env.CLIENT_ORIGIN.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);
