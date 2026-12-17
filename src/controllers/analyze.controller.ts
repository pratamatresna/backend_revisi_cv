import type { Request, Response } from "express";
import { analyzeCv } from "../services/ai/analyze.service.js";
import { fieldService } from "../services/cv/field.service.js";
import type { CV, TargetField } from "../types/cv.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const analyzeController = {
  analyze: asyncHandler(async (req: Request, res: Response) => {
    const field = await fieldService.getOrThrow(req.body.fieldId as string);

    const { analysis, mode } = await analyzeCv(
      req.body.cv as CV,
      field as unknown as TargetField,
      (req.body.jobDescription as string) ?? "",
    );

    res.json({ success: true, data: { analysis, mode } });
  }),
};
