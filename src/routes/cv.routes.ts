import { Router } from "express";
import { cvController } from "../controllers/cv.controller";
import { requireOwner } from "../middleware/owner.middleware";
import { validateBody } from "../middleware/validate.middleware";
import {
  masterSaveSchema,
  parseSchema,
} from "../validators/cv.validator";

export const cvRoutes = Router();

cvRoutes.get("/sample", cvController.sample);
cvRoutes.post("/parse", validateBody(parseSchema), cvController.parse);
cvRoutes.get("/master", requireOwner, cvController.getMaster);
cvRoutes.put(
  "/master",
  requireOwner,
  validateBody(masterSaveSchema),
  cvController.saveMaster,
);
