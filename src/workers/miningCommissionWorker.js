import { Worker } from "bullmq";
import redis from "../queues/redis.js";
import { distributeCommission } from "../services/miningCommissionService.js";
// import dotenv from 'dotenv';
import connectDB from "../config/db.js";
// dotenv.config();
await connectDB();


const miningCommissionWorker = new Worker(
  "mining-commission-queue",
  async (job) => {
    const { userId , amount} = job.data;
    await distributeCommission(userId , amount);
  },
  { connection: redis }
);

console.log("✅ Mining Commission Worker Running...");
miningCommissionWorker.on("completed", (job) => console.log(`🎉 Job ${job.id} done`));
miningCommissionWorker.on("failed", (job, err) => console.error(`💥 Job failed:`, err));

export default miningCommissionWorker;