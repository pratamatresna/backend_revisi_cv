// Mesin lokal (tanpa API key). Nama fungsi lama dipertahankan agar
// pemanggil dan tes yang sudah ada tetap kompatibel.
export {
  buildMockAnalysis,
  mockRewriteText,
  getSampleCv,
  normalizeText,
  scoreText,
  jobTokens,
  recommendationFor,
  clamp,
} from "./heuristic.js";
