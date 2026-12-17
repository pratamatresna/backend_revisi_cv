import rateLimit from "express-rate-limit";
import { env } from "../config/env.js";

export const aiRateLimit = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: env.RATE_LIMIT_MAX,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.ownerKey || req.ip || "unknown",
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Terlalu banyak permintaan AI. Coba lagi sebentar.",
    },
  },
});

export const uploadRateLimit = rateLimit({
  windowMs: env.RATE_LIMIT_WINDOW_MS,
  max: 12,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.ownerKey || req.ip || "unknown",
  message: {
    success: false,
    error: {
      code: "RATE_LIMITED",
      message: "Terlalu banyak upload. Coba lagi sebentar.",
    },
  },
});
