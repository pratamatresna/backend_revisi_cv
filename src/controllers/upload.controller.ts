import type { Request, Response } from "express";
import { extractTextFromFile } from "../services/document/extractText.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";

export const uploadController = {
  upload: asyncHandler(async (req: Request, res: Response) => {
    if (!req.file) {
      throw new ApiError(400, "FILE_REQUIRED", "Pilih file PDF atau DOCX.");
    }

    const extracted = await extractTextFromFile(
      req.file.buffer,
      req.file.mimetype,
      req.file.originalname,
    );

    const warning =
      extracted.text.length < 40
        ? "Teks file hampir tidak terbaca. Kemungkinan PDF berupa gambar; tempel teks CV secara manual."
        : undefined;

    res.json({
      success: true,
      data: {
        text: extracted.text,
        meta: extracted.meta,
        photo: extracted.photo,
        filename: req.file.originalname,
        warning,
      },
    });
  }),
};
