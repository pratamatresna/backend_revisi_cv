import { Router } from "express";
import { cvController } from "../controllers/cv.controller.js";
import { requireOwner } from "../middleware/owner.middleware.js";
import { aiRateLimit } from "../middleware/rateLimit.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import {
  generateSchema,
  masterSaveSchema,
  parseSchema,
} from "../validators/cv.validator.js";

export const cvRoutes = Router();

cvRoutes.get("/sample", cvController.sample);
cvRoutes.post("/generate", aiRateLimit, validateBody(generateSchema), cvController.generate);
cvRoutes.post("/parse", validateBody(parseSchema), cvController.parse);
cvRoutes.get("/master", requireOwner, cvController.getMaster);
cvRoutes.put(
  "/master",
  requireOwner,
  validateBody(masterSaveSchema),
  cvController.saveMaster,
);
