import { Queue } from "bullmq";
import redis from "../config/redis.js";

const queueOptions = {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: "exponential",
      delay: 1000,
    },
    removeOnComplete: true,
  },
};

// Queue setup
export const miningQueue = new Queue("miningQueue", queueOptions);

console.log("✅ Mining Queue connected to Redis successfully!");
