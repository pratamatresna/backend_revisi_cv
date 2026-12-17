import { Router } from "express";
import { uploadController } from "../controllers/upload.controller.js";
import { upload } from "../middleware/upload.middleware.js";
import { uploadRateLimit } from "../middleware/rateLimit.middleware.js";

export const uploadRoutes = Router();

uploadRoutes.post(
  "/",
  uploadRateLimit,
  upload.single("file"),
  uploadController.upload,
);
