type LogMeta = Record<string, unknown>;

function write(level: "info" | "warn" | "error", message: string, meta?: LogMeta) {
  const payload = JSON.stringify({
    level,
    message,
    timestamp: new Date().toISOString(),
    ...meta,
  });

  if (level === "error") console.error(payload);
  else if (level === "warn") console.warn(payload);
  else console.log(payload);
}

export function logInfo(message: string, meta?: LogMeta) {
  write("info", message, meta);
}

export function logWarn(message: string, meta?: LogMeta) {
  write("warn", message, meta);
}

export function logError(message: string, meta?: LogMeta) {
  write("error", message, meta);
}
