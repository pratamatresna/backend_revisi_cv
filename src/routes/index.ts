import { Router } from "express";
import { ensureDb } from "../middleware/db.middleware";
import { healthRoutes } from "./health.routes";
import { uploadRoutes } from "./upload.routes";
import { cvRoutes } from "./cv.routes";
import { fieldRoutes } from "./field.routes";
import { analyzeRoutes } from "./analyze.routes";
import { rewriteRoutes } from "./rewrite.routes";
import { versionRoutes } from "./version.routes";
import { exportRoutes } from "./export.routes";
import { meRoutes } from "./me.routes";

export const apiRouter = Router();

apiRouter.use("/health", healthRoutes);

apiRouter.use(ensureDb);

apiRouter.use("/uploads", uploadRoutes);
apiRouter.use("/cv", cvRoutes);
apiRouter.use("/fields", fieldRoutes);
apiRouter.use("/analyze", analyzeRoutes);
apiRouter.use("/rewrite", rewriteRoutes);
apiRouter.use("/versions", versionRoutes);
apiRouter.use("/exports", exportRoutes);
apiRouter.use("/me", meRoutes);
