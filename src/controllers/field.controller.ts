import type { Request, Response } from "express";
import { fieldService } from "../services/cv/field.service";
import { asyncHandler } from "../utils/asyncHandler";

export const fieldController = {
  list: asyncHandler(async (_req: Request, res: Response) => {
    const fields = await fieldService.list();
    res.json({ success: true, data: { fields } });
  }),
};
