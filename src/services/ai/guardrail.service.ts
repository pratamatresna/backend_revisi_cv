import type { GuardrailResult } from "../../types/cv.js";

function extractNumbers(text: string) {
  return [...text.matchAll(/\b\d+(?:[.,]\d+)?%?\b/g)].map((match) => match[0]);
}

export function checkGuardrail(
  original: string,
  revised: string,
  lang: "id" | "en" = "id",
): GuardrailResult {
  const violations: string[] = [];
  const originalNumbers = new Set(extractNumbers(original));
  const revisedNumbers = extractNumbers(revised);

  for (const number of revisedNumbers) {
    if (!originalNumbers.has(number)) {
      violations.push(
        lang === "en"
          ? `Number "${number}" is not in the original text.`
          : `Angka "${number}" tidak ada di teks asli.`,
      );
    }
  }

  if (revised.trim().length === 0) {
    violations.push(
      lang === "en" ? "Revised text is empty." : "Hasil revisi kosong.",
    );
  }

  if (revised.length > 420) {
    violations.push(
      lang === "en"
        ? "Revised text is too long (more than 420 characters)."
        : "Hasil revisi terlalu panjang (lebih dari 420 karakter).",
    );
  }

  return {
    ok: violations.length === 0,
    violations,
  };
}

export function containsPlaceholder(text: string) {
  return /\[isi angka\]/i.test(text);
}
