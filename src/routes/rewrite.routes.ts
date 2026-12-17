import { Router } from "express";
import { rewriteController } from "../controllers/rewrite.controller.js";
import { requireOwner } from "../middleware/owner.middleware.js";
import { aiRateLimit } from "../middleware/rateLimit.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  rewriteAllSchema,
  rewriteSchema,
} from "../validators/cv.validator.js";

export const rewriteRoutes = Router();

rewriteRoutes.post(
  "/",
  requireOwner,
  aiRateLimit,
  validateBody(rewriteSchema),
  rewriteController.rewriteOne,
);

rewriteRoutes.post(
  "/all",
  requireOwner,
  aiRateLimit,
  validateBody(rewriteAllSchema),
  rewriteController.rewriteAll,
);
