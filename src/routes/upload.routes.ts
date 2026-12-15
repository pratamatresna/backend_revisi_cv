import { Router } from "express";
import { uploadController } from "../controllers/upload.controller";
import { upload } from "../middleware/upload.middleware";
import { uploadRateLimit } from "../middleware/rateLimit.middleware";

export const uploadRoutes = Router();

uploadRoutes.post(
  "/",
  uploadRateLimit,
  upload.single("file"),
  uploadController.upload,
);
