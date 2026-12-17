import type { Request, Response } from "express";
import { fieldService } from "../services/cv/field.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const fieldController = {
  list: asyncHandler(async (_req: Request, res: Response) => {
    const fields = await fieldService.list();
    res.json({ success: true, data: { fields } });
  }),
};
