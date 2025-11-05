// src/queues/statusQueue.js
import pkg from "bullmq";
const { Queue } = pkg;
import redis from "./redis.js";

const QUEUE_NAME = "status-update-queue";

// ✅ Create queue
const statusQueue = new Queue(QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    removeOnComplete: true,
    attempts: 3,
  },
});

// ✅ Ensure repeatable job (12 AM Karachi)
const ensureRepeatable = async () => {
  const schedulers = await statusQueue.getJobSchedulers();
const hasDaily = schedulers.find((s) => s.name === "daily-reset");


  if (!hasDaily) {
    await statusQueue.add(
      "daily-reset",
      {},
      {
        repeat: { cron: "0 0 * * *", tz: "Asia/Karachi" },
        removeOnComplete: true,
      }
    );
    console.log("✅ Daily Reset Job scheduled (midnight, Asia/Karachi)");
  } else {
    console.log("ℹ️ Daily Reset Job already scheduled.");
  }
};

await ensureRepeatable();

console.log("✅ status-update-queue ready");
export default statusQueue;
