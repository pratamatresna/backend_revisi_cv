import type { Request, Response } from "express";
import { aiReady, env } from "../config/env.js";
import { dbStatus } from "../config/db.js";

export function health(_req: Request, res: Response) {
  res.json({
    success: true,
    data: {
      ok: dbStatus() === "connected",
      db: dbStatus(),
      aiMode: env.AI_MODE,
      aiReady,
      timestamp: new Date().toISOString(),
    },
  });
}
