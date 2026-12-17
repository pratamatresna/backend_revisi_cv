import type { Request, Response } from "express";
import { versionService } from "../services/cv/version.service.js";
import { asyncHandler } from "../utils/asyncHandler.js";

export const versionController = {
  create: asyncHandler(async (req: Request, res: Response) => {
    const version = await versionService.create(req.ownerKey, req.body);
    res.status(201).json({ success: true, data: { version } });
  }),

  list: asyncHandler(async (req: Request, res: Response) => {
    const versions = await versionService.list(req.ownerKey);
    res.json({ success: true, data: { versions } });
  }),

  get: asyncHandler(async (req: Request, res: Response) => {
    const version = await versionService.get(req.ownerKey, req.params.id);
    res.json({ success: true, data: { version } });
  }),

  update: asyncHandler(async (req: Request, res: Response) => {
    const version = await versionService.update(
      req.ownerKey,
      req.params.id,
      req.body,
    );
    res.json({ success: true, data: { version } });
  }),

  remove: asyncHandler(async (req: Request, res: Response) => {
    const result = await versionService.remove(req.ownerKey, req.params.id);
    res.json({ success: true, data: result });
  }),

  removeAll: asyncHandler(async (req: Request, res: Response) => {
    const result = await versionService.removeAll(req.ownerKey);
    res.json({ success: true, data: result });
  }),
};
