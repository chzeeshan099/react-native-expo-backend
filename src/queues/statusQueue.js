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

// ✅ Ensure repeatable job (2:30 PM Karachi)
const ensureRepeatable = async () => {
  const schedulers = await statusQueue.getJobSchedulers();
  console.log("Current scheduled jobs:", schedulers);

  // ✅ Remove any existing daily-reset jobs (using new method)
  for (const scheduler of schedulers) {
    if (scheduler.name === "daily-reset") {
      await statusQueue.removeJobScheduler(scheduler.id);
      console.log("🗑️ Removed existing daily-reset job");
    }
  }

  // Add new job with correct timing
  await statusQueue.add(
    "daily-reset",
    {},
    {
      repeat: { cron: "25 17 * * *", tz: "Asia/Karachi" },
      removeOnComplete: true,
    }
  );
  console.log("✅ Daily Reset Job scheduled (2:30 PM, Asia/Karachi)");

  // Verify the job was scheduled
  const updatedSchedulers = await statusQueue.getJobSchedulers();
  console.log("Updated scheduled jobs:", updatedSchedulers);
};

await ensureRepeatable();

console.log("✅ status-update-queue ready");
export default statusQueue;
