import { env } from "../../config/env.js";
import { cvSchema } from "../../validators/cv.validator.js";
import type { CV } from "../../types/cv.js";
import { logWarn } from "../../utils/logger.js";
import { cacheKey, cacheGet, cacheSet } from "./cache.js";
import { heuristicExtract } from "./heuristicExtract.js";
import { getLlmConfig, llmText, llmLabel } from "./llm.js";
import { normalizeText } from "./heuristic.js";
import { detectLanguage, toFirstPersonProfile } from "../../utils/language.js";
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

function normalizedIncludes(haystack: string, needle: string) {
  const normalizedNeedle = normalizeText(needle);
  if (!normalizedNeedle) return false;
  return normalizeText(haystack).includes(normalizedNeedle);
}

function groundCv(
  parsed: CV,
  heuristic: CV,
  text: string,
  photo?: string,
  language?: "id" | "en",
): CV {
  const cv: CV = { ...parsed };
  cv.bahasa = language ?? heuristic.bahasa ?? detectLanguage(text);

  // Nama tidak boleh dikarang. Bila nama dari LLM tidak ada di teks CV
  // (atau masih memakai nama contoh), pakai hasil parser lokal.
  const parsedName = parsed.header.nama?.trim() ?? "";
  const heuristicName = heuristic.header.nama?.trim() ?? "";
  const looksLikeSample = /^raka\s+pratama$/i.test(parsedName);

  if (
    heuristicName &&
    (!parsedName || looksLikeSample || !normalizedIncludes(text, parsedName))
  ) {
    cv.header = { ...cv.header, nama: heuristicName };
  }

  for (const key of [
    "kontak",
    "email",
    "linkedin",
    "portofolio",
    "domisili",
  ] as const) {
    if (!cv.header[key]?.trim() && heuristic.header[key]?.trim()) {
      cv.header[key] = heuristic.header[key];
    }
  }

  if (photo) cv.header.foto = photo;
  else if (!cv.header.foto && heuristic.header.foto) {
    cv.header.foto = heuristic.header.foto;
  }

  if (!cv.profil.trim() && heuristic.profil) cv.profil = heuristic.profil;
  cv.profil = toFirstPersonProfile(
    cv.profil,
    cv.bahasa ?? "id",
    cv.header.nama,
  );
  if (cv.pendidikan.length === 0 && heuristic.pendidikan.length > 0) {
    cv.pendidikan = heuristic.pendidikan;
  }
  if (
    cv.pengalamanKerja.length === 0 &&
    heuristic.pengalamanKerja.length > 0
  ) {
    cv.pengalamanKerja = heuristic.pengalamanKerja;
  }
  if (
    cv.pengalamanOrganisasi.length === 0 &&
    heuristic.pengalamanOrganisasi.length > 0
  ) {
    cv.pengalamanOrganisasi = heuristic.pengalamanOrganisasi;
  }

  const skills = cv.keahlian;
  if (
    skills.bahasa.length === 0 &&
    skills.software.length === 0 &&
    skills.lainnya.length === 0
  ) {
    cv.keahlian = heuristic.keahlian;
  }

  return cv;
}

export async function extractCv(
  text: string,
  options: {
    filename?: string;
    photo?: string;
    bahasa?: "id" | "en";
  } = {},
): Promise<{
  cv: CV;
  mode: string;
}> {
  const heuristic = heuristicExtract({
    text,
    filename: options.filename,
    photo: options.photo,
  });
  if (options.bahasa) heuristic.bahasa = options.bahasa;
  const config = getLlmConfig();

  if (!config) {
    heuristic.profil = toFirstPersonProfile(
      heuristic.profil,
      heuristic.bahasa ?? "id",
      heuristic.header.nama,
    );
    return { cv: heuristic, mode: "heuristic" };
  }

  const key = cacheKey(
    "extract",
    llmLabel(config),
    options.bahasa ?? "auto",
    text,
    options.filename,
    options.photo ? "photo" : "",
  );
  const cached = cacheGet<CV>(key);
  if (cached) return { cv: structuredClone(cached), mode: "cache" };

  try {
    const languageInstruction = options.bahasa
      ? `\n\nMODE BAHASA WAJIB: ${
          options.bahasa === "en"
            ? "English (en). Terjemahkan isi CV ke bahasa Inggris bila belum."
            : "Bahasa Indonesia (id). Terjemahkan isi CV ke bahasa Indonesia bila belum."
        }`
      : "";
    const raw = await llmText(config, {
      system: EXTRACT_SYSTEM,
      user: `<cv_text>\n${text.slice(0, 24_000)}\n</cv_text>${languageInstruction}\n\nKembalikan JSON valid saja.`,
      maxTokens: 4_000,
      temperature: 0,
    });

    const parsed = cvSchema.parse(parseJson(raw)) as CV;
    const grounded = groundCv(
      parsed,
      heuristic,
      text,
      options.photo,
      options.bahasa,
    );
    cacheSet(key, grounded, 6 * 60 * 60_000);
    return { cv: grounded, mode: config.provider };
  } catch (error) {
    logWarn("Ekstraksi AI gagal, memakai parser lokal", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    heuristic.profil = toFirstPersonProfile(
      heuristic.profil,
      heuristic.bahasa ?? "id",
      heuristic.header.nama,
    );
    return { cv: heuristic, mode: "heuristic-fallback" };
  }
}

// `env` tetap dipakai untuk memastikan konfigurasi tervalidasi saat modul dimuat.
void env;
