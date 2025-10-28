import { Worker } from "bullmq";
import redis from "../queues/redis.js";
import { distributeCommission } from "../services/miningCommissionService.js";

const miningCommissionWorker = new Worker(
  "mining-commission-queue",
  async (job) => {
    const { userId } = job.data;
    await distributeCommission(userId);
  },
  { connection: redis }
);

console.log("✅ Mining Commission Worker Running...");
miningCommissionWorker.on("completed", (job) => console.log(`🎉 Job ${job.id} done`));
miningCommissionWorker.on("failed", (job, err) => console.error(`💥 Job failed:`, err));

export default miningCommissionWorker;