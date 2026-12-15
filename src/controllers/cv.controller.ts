import type { Request, Response } from "express";
import { cvService } from "../services/cv/cv.service";
import { extractCv } from "../services/ai/extract.service";
import { getSampleCv } from "../services/ai/mock";
import { asyncHandler } from "../utils/asyncHandler";

export const cvController = {
  parse: asyncHandler(async (req: Request, res: Response) => {
    const { cv, mode } = await extractCv(req.body.text as string);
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
