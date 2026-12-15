import type { Request, Response } from "express";
import { analyzeCv } from "../services/ai/analyze.service";
import { fieldService } from "../services/cv/field.service";
import type { CV, TargetField } from "../types/cv";
import { asyncHandler } from "../utils/asyncHandler";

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
