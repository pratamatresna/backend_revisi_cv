import { Router } from "express";
import { exportController } from "../controllers/export.controller";
import { requireOwner } from "../middleware/owner.middleware";
import { validateBody } from "../middleware/validate.middleware";
import { exportSchema } from "../validators/cv.validator";

export const exportRoutes = Router();

exportRoutes.post(
  "/pdf",
  requireOwner,
  validateBody(exportSchema),
  exportController.pdf,
);

exportRoutes.post(
  "/docx",
  requireOwner,
  validateBody(exportSchema),
  exportController.docx,
);
