// queues/stakingQueue.js
import { Queue } from "bullmq";
import redis from "./redis.js";

/**
 * Staking Queue:
 * Urdu: Ye queue daily staking income (1%) release karne ke liye use hoti hai.
 */
const stakingQueue = new Queue("stakingQueue", {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: true,
    attempts: 3,
  },
});

export default stakingQueue;
