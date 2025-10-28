import { Queue } from "bullmq";
import redis from "./redis.js";

const miningCommissionQueue = new Queue("mining-commission-queue", {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: true,
    attempts: 3,
    backoff: { type: "exponential", delay: 1000 },
  },
});

console.log("✅ Mining Queue connected to Redis successfully!");
export default miningCommissionQueue;
