import mongoose from "mongoose";
import { env } from "../config/env";
import { connectDb } from "../config/db";
import { FIELD_SEED } from "./fields.seed";
import { targetFieldRepository } from "../repositories/targetField.repository";

async function main() {
  await connectDb(env.MONGODB_URI);
  await targetFieldRepository.bulkUpsert(FIELD_SEED);
  const count = await mongoose.connection
    .collection("targetfields")
    .countDocuments();
  console.log(`Seed selesai. total target_fields = ${count}`);
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error("Seed gagal:", error instanceof Error ? error.message : error);
  process.exit(1);
});
