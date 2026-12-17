import { Router } from "express";
import { analyzeController } from "../controllers/analyze.controller.js";
import { requireOwner } from "../middleware/owner.middleware.js";
import { aiRateLimit } from "../middleware/rateLimit.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { analyzeSchema } from "../validators/cv.validator.js";

export const analyzeRoutes = Router();

analyzeRoutes.post(
  "/",
  requireOwner,
  aiRateLimit,
  validateBody(analyzeSchema),
  analyzeController.analyze,
);
