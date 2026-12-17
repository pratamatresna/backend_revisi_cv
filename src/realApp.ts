import { randomUUID } from "node:crypto";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";
import { allowedOrigins } from "./config/env.js";
import { errorHandler } from "./middleware/error.middleware.js";
import { notFound } from "./middleware/notFound.middleware.js";
import { apiRouter } from "./routes/index.js";
import { ApiError } from "./utils/ApiError.js";

const app = express();

app.set("trust proxy", 1);

app.use((req, res, next) => {
  req.requestId = req.header("x-request-id") || randomUUID();
  res.setHeader("X-Request-Id", req.requestId);
  next();
});

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);

app.use(
  cors({
    origin(origin, callback) {
      const vercelPreview =
        typeof origin === "string" &&
        /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.vercel\.app$/i.test(origin);
      const localDev =
        typeof origin === "string" &&
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);

      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        vercelPreview ||
        localDev
      ) {
        callback(null, true);
        return;
      }
      callback(
        new ApiError(403, "CORS_ORIGIN", "Origin tidak diizinkan oleh CORS."),
      );
    },
    credentials: false,
    allowedHeaders: ["Content-Type", "X-Client-Id", "X-Request-Id"],
    exposedHeaders: ["X-Page-Count", "X-Filename"],
  }),
);

app.use(express.json({ limit: "4mb" }));
app.use(mongoSanitize({ replaceWith: "_" }));

app.get("/", (_req, res) => {
  res.json({
    success: true,
    data: {
      name: "RevisiCV API",
      version: "1.0.0",
      docs: "/api/v1/health",
    },
  });
});

app.use("/api/v1", apiRouter);

app.use(notFound);
app.use(errorHandler);

export default app;
