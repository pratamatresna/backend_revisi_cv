import type { Request, Response } from "express";
import { versionService } from "../services/cv/version.service.js";
import { generatePdf } from "../services/document/pdfExport.service.js";
import { generateDocx } from "../services/document/docxExport.service.js";
import type { CV } from "../types/cv.js";
import { buildFileName } from "../utils/filename.js";
import { asyncHandler } from "../utils/asyncHandler.js";

type ExportVersion = {
  cv: CV;
  bidangNama: string;
  urutanBagian: string[];
};

async function loadVersion(ownerKey: string, versionId: string) {
  return (await versionService.get(ownerKey, versionId)) as unknown as ExportVersion;
}

function setDownloadHeaders(
  res: Response,
  filename: string,
  contentType: string,
) {
  res.setHeader("Content-Type", contentType);
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("X-Filename", filename);
  res.setHeader("Cache-Control", "no-store");
}

export const exportController = {
  pdf: asyncHandler(async (req: Request, res: Response) => {
    const version = await loadVersion(req.ownerKey, req.body.versionId);
    const { buffer, pageCount } = await generatePdf(
      version.cv,
      version.urutanBagian,
    );
    const filename = buildFileName(
      version.cv.header.nama,
      version.bidangNama,
      "pdf",
    );

    setDownloadHeaders(res, filename, "application/pdf");
    res.setHeader("X-Page-Count", String(pageCount));
    res.send(buffer);
  }),

  docx: asyncHandler(async (req: Request, res: Response) => {
    const version = await loadVersion(req.ownerKey, req.body.versionId);
    const buffer = await generateDocx(version.cv, version.urutanBagian);
    const filename = buildFileName(
      version.cv.header.nama,
      version.bidangNama,
      "docx",
    );

    setDownloadHeaders(
      res,
      filename,
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    );
    res.send(buffer);
  }),
};
