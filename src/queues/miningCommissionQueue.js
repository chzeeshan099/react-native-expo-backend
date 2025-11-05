// src/queues/miningCommissionQueue.js
import pkg from "bullmq";
const { Queue } = pkg;

import redis from "./redis.js";

const QUEUE_NAME = "mining-commission-queue";

const miningCommissionQueue = new Queue(QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: true,
    attempts: 3,
    backoff: { type: "exponential", delay: 1000 },
  },
});

console.log("✅ Mining Commission Queue initialized");
export default miningCommissionQueue;
