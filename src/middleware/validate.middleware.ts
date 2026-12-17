import type { RequestHandler } from "express";
import type { ZodTypeAny } from "zod";
import { ApiError } from "../utils/ApiError.js";

export function validateBody(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      next(
        new ApiError(
          400,
          "VALIDATION_ERROR",
          "Data yang dikirim tidak valid.",
          result.error.flatten(),
        ),
      );
      return;
    }

    req.body = result.data;
    next();
  };
}

export function validateParams(schema: ZodTypeAny): RequestHandler {
  return (req, _res, next) => {
    const result = schema.safeParse(req.params);

    if (!result.success) {
      next(
        new ApiError(
          400,
          "VALIDATION_ERROR",
          "Parameter tidak valid.",
          result.error.flatten(),
        ),
      );
      return;
    }

    req.params = result.data as typeof req.params;
    next();
  };
}
