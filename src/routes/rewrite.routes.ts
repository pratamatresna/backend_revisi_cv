import { Router } from "express";
import { rewriteController } from "../controllers/rewrite.controller";
import { requireOwner } from "../middleware/owner.middleware";
import { aiRateLimit } from "../middleware/rateLimit.middleware";
import { validateBody } from "../middleware/validate.middleware";
import {
  rewriteAllSchema,
  rewriteSchema,
} from "../validators/cv.validator";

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
