import type { NextFunction, Request, Response } from "express";
import { ApiError } from "../utils/ApiError.js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function requireOwner(
  req: Request,
  _res: Response,
  next: NextFunction,
) {
  const ownerKey = req.header("x-client-id")?.trim();

  if (!ownerKey || !UUID_RE.test(ownerKey)) {
    next(
      new ApiError(
        400,
        "OWNER_REQUIRED",
        "Header X-Client-Id wajib diisi dengan UUID v4 yang valid.",
      ),
    );
    return;
  }

  req.ownerKey = ownerKey;
  next();
}
