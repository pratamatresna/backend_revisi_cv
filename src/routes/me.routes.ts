import { Router } from "express";
import { versionController } from "../controllers/version.controller.js";
import { requireOwner } from "../middleware/owner.middleware.js";

export const meRoutes = Router();

meRoutes.delete("/data", requireOwner, versionController.removeAll);
