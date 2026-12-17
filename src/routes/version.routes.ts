import { Router } from "express";
import { versionController } from "../controllers/version.controller.js";
import { requireOwner } from "../middleware/owner.middleware.js";
import { validateBody, validateParams } from "../middleware/validate.middleware.js";
import {
  versionCreateSchema,
  versionIdParamSchema,
  versionUpdateSchema,
} from "../validators/cv.validator.js";

export const versionRoutes = Router();

versionRoutes.get("/", requireOwner, versionController.list);
versionRoutes.post(
  "/",
  requireOwner,
  validateBody(versionCreateSchema),
  versionController.create,
);
versionRoutes.get(
  "/:id",
  requireOwner,
  validateParams(versionIdParamSchema),
  versionController.get,
);
versionRoutes.patch(
  "/:id",
  requireOwner,
  validateParams(versionIdParamSchema),
  validateBody(versionUpdateSchema),
  versionController.update,
);
versionRoutes.delete(
  "/:id",
  requireOwner,
  validateParams(versionIdParamSchema),
  versionController.remove,
);
