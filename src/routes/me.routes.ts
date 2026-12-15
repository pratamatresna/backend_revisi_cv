import { Router } from "express";
import { versionController } from "../controllers/version.controller";
import { requireOwner } from "../middleware/owner.middleware";

export const meRoutes = Router();

meRoutes.delete("/data", requireOwner, versionController.removeAll);
