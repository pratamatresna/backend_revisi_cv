import { Router } from "express";
import { ensureDb } from "../middleware/db.middleware.js";
import { healthRoutes } from "./health.routes.js";
import { uploadRoutes } from "./upload.routes.js";
import { cvRoutes } from "./cv.routes.js";
import { fieldRoutes } from "./field.routes.js";
import { analyzeRoutes } from "./analyze.routes.js";
import { rewriteRoutes } from "./rewrite.routes.js";
import { versionRoutes } from "./version.routes.js";
import { exportRoutes } from "./export.routes.js";
import { meRoutes } from "./me.routes.js";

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
