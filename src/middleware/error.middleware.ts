import type { ErrorRequestHandler } from "express";
import multer from "multer";
import { ZodError } from "zod";
import { isProd } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";
import { logError } from "../utils/logger.js";

export const errorHandler: ErrorRequestHandler = (
  error,
  req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const requestId = req.requestId;

  if (error instanceof ApiError) {
    logError(error.message, {
      requestId,
      code: error.code,
      status: error.status,
    });
    res.status(error.status).json({
      success: false,
      error: {
        code: error.code,
        message: error.message,
        details: error.details,
      },
      requestId,
    });
    return;
  }

  if (error instanceof ZodError) {
    res.status(400).json({
      success: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Data tidak valid.",
        details: error.flatten(),
      },
      requestId,
    });
    return;
  }

  if (error instanceof multer.MulterError) {
    res.status(400).json({
      success: false,
      error: {
        code: "UPLOAD_ERROR",
        message:
          error.code === "LIMIT_FILE_SIZE"
            ? "Ukuran file melebihi batas 4 MB."
            : "Upload file gagal.",
      },
      requestId,
    });
    return;
  }

  logError("Unhandled error", {
    requestId,
    name: error instanceof Error ? error.name : "unknown",
    reason: error instanceof Error ? error.message : "unknown",
  });

  res.status(500).json({
    success: false,
    error: {
      code: "INTERNAL_ERROR",
      message: isProd
        ? "Terjadi kesalahan pada server."
        : error instanceof Error
          ? error.message
          : "Terjadi kesalahan pada server.",
    },
    requestId,
  });
};
