import { createHash } from "node:crypto";

type CacheEntry = {
  value: unknown;
  expiresAt: number;
  createdAt: number;
};

const MAX_ENTRIES = 250;
const DEFAULT_TTL_MS = 30 * 60_000;
const store = new Map<string, CacheEntry>();

export function cacheKey(...parts: (string | number | undefined | null)[]) {
  const hash = createHash("sha256");
  for (const part of parts) {
    hash.update(String(part ?? ""));
    hash.update("\u0000");
  }
  return hash.digest("hex");
}

export function cacheGet<T>(key: string): T | undefined {
  const entry = store.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= Date.now()) {
    store.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function cacheSet(key: string, value: unknown, ttlMs = DEFAULT_TTL_MS) {
  if (store.size >= MAX_ENTRIES) {
    const oldest = [...store.entries()]
      .sort((a, b) => a[1].createdAt - b[1].createdAt)
      .slice(0, Math.ceil(MAX_ENTRIES / 4));
    for (const [oldKey] of oldest) store.delete(oldKey);
  }

  const now = Date.now();
  store.set(key, { value, expiresAt: now + ttlMs, createdAt: now });
}

export function cacheStats() {
  return { size: store.size, max: MAX_ENTRIES };
}
