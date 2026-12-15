import mongoose from "mongoose";

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalCache = globalThis as typeof globalThis & {
  __revisiCvMongoose?: MongooseCache;
};

const cached: MongooseCache =
  globalCache.__revisiCvMongoose ?? (globalCache.__revisiCvMongoose = {
    conn: null,
    promise: null,
  });

export async function connectDb(uri: string) {
  if (cached.conn) return cached.conn;

  if (!cached.promise) {
    mongoose.set("strictQuery", true);
    cached.promise = mongoose.connect(uri, {
      dbName: "revisicv",
      serverSelectionTimeoutMS: 12_000,
      maxPoolSize: 10,
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

export function dbStatus() {
  const state = mongoose.connection.readyState;
  if (state === 1) return "connected";
  if (state === 2) return "connecting";
  if (state === 3) return "disconnecting";
  return "disconnected";
}
