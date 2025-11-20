
import pkg from "bullmq";
const { Queue } = pkg;

import redis from "./redis.js";

const QUEUE_NAME = "upgradeQueue";

const upgradeQueue = new Queue(QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: true,
    attempts: 3,
    backoff: { type: "exponential", delay: 1000 },
  },
});
console.log("✅ Mining Commission Queue initialized");
export default upgradeQueue;
