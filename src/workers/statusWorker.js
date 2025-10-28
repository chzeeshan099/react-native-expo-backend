import { Worker } from "bullmq";
import redis from "../queues/redis.js";
import { markUserInactive } from "../services/statusService.js";
// import dotenv from 'dotenv';
import connectDB from "../config/db.js";
// dotenv.config();
connectDB();

const statusWorker = new Worker(
  "status-update-queue",
  async (job) => {
    const { userId } = job.data;
    await markUserInactive(userId);
  },
  { connection: redis }
);

console.log("✅ Status Update Worker Running...");
statusWorker.on("completed", (job) => console.log(`🎉 Job ${job.id} done`));
statusWorker.on("failed", (job, err) => console.error(`💥 Job failed:`, err));

export default statusWorker;
