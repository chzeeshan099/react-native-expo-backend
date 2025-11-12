// queues/binaryQueue.js
import { Queue } from "bullmq";
import redis from "./redis.js";

/**
 * Binary Queue:
 * Urdu: Jab koi user plan buy karta hai aur binary node create hota hai,
 * to us node ko process karne ke liye hum ye queue use karte hain.
 */
const binaryQueue = new Queue("binaryQueue", {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: true,
    attempts: 3,
  },
});

export default binaryQueue;
