import { Router } from "express";
import { analyzeController } from "../controllers/analyze.controller";
import { requireOwner } from "../middleware/owner.middleware";
import { aiRateLimit } from "../middleware/rateLimit.middleware";
import { validateBody } from "../middleware/validate.middleware";
import { analyzeSchema } from "../validators/cv.validator";

export const analyzeRoutes = Router();

analyzeRoutes.post(
  "/",
  requireOwner,
  aiRateLimit,
  validateBody(analyzeSchema),
  analyzeController.analyze,
);
