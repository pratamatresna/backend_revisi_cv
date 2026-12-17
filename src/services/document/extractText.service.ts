import { extractText, getDocumentProxy } from "unpdf";
import mammoth from "mammoth";
import { fileTypeFromBuffer } from "file-type";
import { ApiError } from "../../utils/ApiError.js";
import {
  extractPhotoFromDocx,
  extractPhotoFromPdf,
} from "./photo.service.js";

export async function extractTextFromFile(
  buffer: Buffer,
  mime: string,
  filename: string,
) {
  const detected = await fileTypeFromBuffer(buffer);
  const type = detected?.mime ?? mime;
  const lowerName = filename.toLowerCase();

  if (type === "application/pdf" || lowerName.endsWith(".pdf")) {
    try {
      const pdf = await getDocumentProxy(new Uint8Array(buffer));
      const { text, totalPages } = await extractText(pdf, { mergePages: true });
      return {
        text: String(text).trim(),
        meta: { kind: "pdf" as const, pages: totalPages },
        photo: extractPhotoFromPdf(buffer),
      };
    } catch {
      throw new ApiError(
        400,
        "FILE_UNREADABLE",
        "PDF tidak bisa dibaca. Pastikan file tidak terkunci atau rusak.",
      );
    }
  }

  if (
    type ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lowerName.endsWith(".docx")
  ) {
    try {
      const result = await mammoth.extractRawText({ buffer });
      const photo = await extractPhotoFromDocx(buffer);
      return {
        text: result.value.trim(),
        meta: { kind: "docx" as const, pages: null },
        photo,
      };
    } catch {
      throw new ApiError(
        400,
        "FILE_UNREADABLE",
        "DOCX tidak bisa dibaca. Pastikan file tidak rusak atau terenkripsi.",
      );
    }
  }

  throw new ApiError(
    400,
    "UNSUPPORTED_FILE",
    "Format file harus PDF atau DOCX.",
  );
}
