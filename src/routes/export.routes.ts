import { Router } from "express";
import { exportController } from "../controllers/export.controller.js";
import { requireOwner } from "../middleware/owner.middleware.js";
import { validateBody } from "../middleware/validate.middleware.js";
import { exportSchema } from "../validators/cv.validator.js";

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
