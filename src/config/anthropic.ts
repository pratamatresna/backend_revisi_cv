import Anthropic from "@anthropic-ai/sdk";
import { env } from "./env";
import { ApiError } from "../utils/ApiError";

let client: Anthropic | null = null;

export function getAnthropic() {
  if (!env.ANTHROPIC_API_KEY.trim()) {
    throw new ApiError(
      503,
      "AI_NOT_CONFIGURED",
      "ANTHROPIC_API_KEY belum diisi di environment backend.",
    );
  }

  client ??= new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  return client;
}
