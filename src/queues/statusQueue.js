import { Queue } from "bullmq";
import redis from "./redis.js";

const statusQueue  = new Queue("status-update-queue", {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: true,
    attempts: 3,
    backoff: { type: "exponential", delay: 1000 },
  },
});

console.log("✅ status-update-queue connected to Redis successfully!");
export default statusQueue ;
