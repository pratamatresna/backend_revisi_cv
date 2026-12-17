import multer from "multer";
import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const maxBytes = Math.min(env.MAX_UPLOAD_MB, 4) * 1024 * 1024;

export const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxBytes,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    const allowed = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ];
    const lowerName = file.originalname.toLowerCase();
    const extensionAllowed =
      lowerName.endsWith(".pdf") || lowerName.endsWith(".docx");

    if (!allowed.includes(file.mimetype) && !extensionAllowed) {
      callback(
        new ApiError(
          400,
          "UNSUPPORTED_FILE",
          "Format file harus PDF atau DOCX.",
        ),
      );
      return;
    }

    callback(null, true);
  },
});
