import type { Request, Response } from "express";
import { fieldService } from "../services/cv/field.service.js";
import { streamRewrite } from "../services/ai/rewrite.service.js";
import { collectPointRefs, findPointInCv } from "../services/ai/points.js";
import type { CV, RewriteTarget, TargetField } from "../types/cv.js";
import { initSse, sendSse } from "../utils/sse.js";
import { logWarn } from "../utils/logger.js";

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : "Terjadi kesalahan AI.";
}

export const rewriteController = {
  rewriteOne: async (req: Request, res: Response) => {
    initSse(res);
    const abort = new AbortController();

    res.on("close", () => {
      if (!res.writableEnded) abort.abort();
    });

    try {
      const field = await fieldService.getOrThrow(req.body.fieldId as string);
      const target = req.body.target as RewriteTarget;

      sendSse(res, "point:start", { target });

      for await (const chunk of streamRewrite({
        cv: req.body.cv as CV,
        field: field as unknown as TargetField,
        jobDescription: (req.body.jobDescription as string) ?? "",
        target,
        instruction: (req.body.instruction as string) ?? "",
        signal: abort.signal,
      })) {
        if (chunk.type === "delta") {
          sendSse(res, "point:delta", { text: chunk.text });
        } else {
          sendSse(res, "point:done", {
            text: chunk.text,
            guardrail: chunk.guardrail,
          });
        }
      }
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") {
        logWarn("Rewrite gagal", {
          requestId: req.requestId,
          reason: errorMessage(error),
        });
        sendSse(res, "error", {
          code: "REWRITE_FAILED",
          message: errorMessage(error),
        });
      }
    } finally {
      if (!res.writableEnded) res.end();
    }
  },

  rewriteAll: async (req: Request, res: Response) => {
    initSse(res);
    const abort = new AbortController();

    res.on("close", () => {
      if (!res.writableEnded) abort.abort();
    });

    try {
      const field = await fieldService.getOrThrow(req.body.fieldId as string);
      const cv = req.body.cv as CV;
      const jobDescription = (req.body.jobDescription as string) ?? "";
      const instruction = (req.body.instruction as string) ?? "";

      const profileTarget =
        cv.profilKeputusan === "buang"
          ? []
          : [{ target: { kind: "profile" as const }, pointId: "profil", label: "Profil" }];

      const pointTargets = collectPointRefs(cv)
        .filter((ref) => {
          const point = findPointInCv(cv, ref.section, ref.entryId, ref.pointId);
          if (!point) return false;
          if (point.keputusan === "buang") return false;
          if (point.keputusan === "belum" && point.rekomendasi === "buang") {
            return false;
          }
          return true;
        })
        .map((ref) => ({
          target: {
            kind: "point" as const,
            section: ref.section,
            entryId: ref.entryId,
            pointId: ref.pointId,
          },
          pointId: ref.pointId,
          label: ref.label,
        }));

      const targets: {
        target: RewriteTarget;
        pointId: string;
        label: string;
      }[] = [...profileTarget, ...pointTargets];

      sendSse(res, "run:start", { total: targets.length });

      for (const item of targets) {
        if (abort.signal.aborted) break;

        sendSse(res, "point:start", {
          pointId: item.pointId,
          label: item.label,
        });

        try {
          for await (const chunk of streamRewrite({
            cv,
            field: field as unknown as TargetField,
            jobDescription,
            target: item.target,
            instruction,
            signal: abort.signal,
          })) {
            if (chunk.type === "delta") {
              sendSse(res, "point:delta", {
                pointId: item.pointId,
                text: chunk.text,
              });
            } else {
              sendSse(res, "point:done", {
                pointId: item.pointId,
                text: chunk.text,
                guardrail: chunk.guardrail,
              });
            }
          }
        } catch (error) {
          if ((error as Error)?.name === "AbortError") break;
          sendSse(res, "point:error", {
            pointId: item.pointId,
            message: errorMessage(error),
          });
        }
      }

      sendSse(res, "run:done", { total: targets.length });
    } catch (error) {
      if ((error as Error)?.name !== "AbortError") {
        logWarn("Rewrite-all gagal", {
          requestId: req.requestId,
          reason: errorMessage(error),
        });
        sendSse(res, "error", {
          code: "REWRITE_ALL_FAILED",
          message: errorMessage(error),
        });
      }
    } finally {
      if (!res.writableEnded) res.end();
    }
  },
};
