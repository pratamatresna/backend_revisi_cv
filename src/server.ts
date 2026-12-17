import mongoose from "mongoose";
import app from "./realApp.js";
import { connectDb } from "./config/db.js";
import { env, isProd } from "./config/env.js";
import { logError, logInfo } from "./utils/logger.js";

async function start() {
  try {
    await connectDb(env.MONGODB_URI);
    logInfo("MongoDB terhubung");

    app.listen(env.PORT, () => {
      logInfo(`RevisiCV API berjalan di http://localhost:${env.PORT}`, {
        env: env.NODE_ENV,
        aiMode: env.AI_MODE,
      });
    });
  } catch (error) {
    logError("Gagal menjalankan server", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    process.exit(1);
  }
}

async function shutdown() {
  try {
    await mongoose.disconnect();
  } finally {
    process.exit(0);
  }
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

if (!isProd) {
  logInfo("Mode development: gunakan AI_MODE=mock untuk mencoba tanpa API key.");
}

void start();
