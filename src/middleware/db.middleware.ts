import type { NextFunction, Request, Response } from "express";
import { connectDb } from "../config/db";
import { env } from "../config/env";
import { ApiError } from "../utils/ApiError";
import { logError } from "../utils/logger";

export async function ensureDb(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  try {
    await connectDb(env.MONGODB_URI);
    next();
  } catch (error) {
    logError("Koneksi MongoDB gagal", {
      requestId: req.requestId,
      reason: error instanceof Error ? error.message : "unknown",
    });
    next(
      new ApiError(
        503,
        "DB_UNAVAILABLE",
        "Database sedang tidak tersedia. Coba lagi beberapa saat.",
      ),
    );
  }
}
