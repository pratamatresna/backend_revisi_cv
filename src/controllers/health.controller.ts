import type { Request, Response } from "express";
import { aiReady, env } from "../config/env";
import { dbStatus } from "../config/db";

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
