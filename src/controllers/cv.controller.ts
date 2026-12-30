import type { Request, Response } from "express";
import { cvService } from "../services/cv/cv.service.js";
import { extractCv } from "../services/ai/extract.service.js";
import { generateCv } from "../services/ai/generate.service.js";
import { getSampleCv } from "../services/ai/mock.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const cvController = {
  parse: asyncHandler(async (req: Request, res: Response) => {
    const { cv, mode } = await extractCv(req.body.text as string, {
      filename: req.body.filename as string | undefined,
      photo: req.body.photo as string | undefined,
      bahasa: req.body.bahasa as "id" | "en" | undefined,
    });
    res.json({ success: true, data: { cv, mode } });
  }),

  generate: asyncHandler(async (req: Request, res: Response) => {
    const { cv, mode } = await generateCv({
      description: req.body.description as string,
      photo: req.body.photo as string | undefined,
      bahasa: req.body.bahasa as "id" | "en" | undefined,
    });
    res.json({ success: true, data: { cv, mode } });
  }),

  sample: asyncHandler(async (_req: Request, res: Response) => {
    res.json({
      success: true,
      data: { cv: getSampleCv(), mode: "sample" },
    });
  }),

  getMaster: asyncHandler(async (req: Request, res: Response) => {
    const cv = await cvService.getMaster(req.ownerKey);
    res.json({ success: true, data: { cv } });
  }),

  saveMaster: asyncHandler(async (req: Request, res: Response) => {
    const cv = await cvService.saveMaster(req.ownerKey, req.body.cv);
    res.json({ success: true, data: { cv } });
  }),
};
