// src/workers/miningCommissionWorker.js
import pkg from "bullmq";
const { Worker } = pkg;

import redis from "../queues/redis.js";
import connectDB from "../config/db.js";
import { distributeCommissionBatch } from "../services/miningCommissionService.js";

await connectDB();

const QUEUE_NAME = "mining-commission-queue";

// ⚙️  concurrency 10 means 10 jobs (users) will process simultaneously
const miningCommissionWorker = new Worker(
  QUEUE_NAME,
  async (job) => {
    const { userId, amount } = job.data;
    await distributeCommissionBatch(userId, amount);
  },
  {
    connection: redis,
    concurrency: 10,
  }
);

miningCommissionWorker.on("completed", (job) =>
  console.log(`🎯 Job completed: ${job.id}`)
);

miningCommissionWorker.on("failed", (job, err) =>
  console.error(`❌ Job failed: ${job.id}`, err)
);

console.log("🚀 Mining Commission Worker running with concurrency 10");
export default miningCommissionWorker;
