// import { Worker, QueueScheduler } from "bullmq";
import pkg from "bullmq";
const { Worker, QueueScheduler } = pkg;
import redis from "../queues/redis.js";
import BinaryUser from "../modules/binary/model.js";
import UserStackingPlan from "../modules/stacking/userStackingPlan.js";
import { creditToWallet } from "../utils/walletHelper.js";
import connectDB from "../config/db.js";
import dotenv from "dotenv";
import BinaryMeta from "../modules/model/binaryMeta.js";


dotenv.config();

console.log(
  "🔍 Checking MONGO_URI:",
  process.env.MONGO_URI ? "✅ Found" : "❌ Missing"
);
console.log(
  "🔍 Checking REDIS_URL:",
  process.env.REDIS_URL ? "✅ Found" : "❌ Missing"
);

try {
  await connectDB();
  console.log("✅ Database connected in worker");
} catch (error) {
  console.error("❌ Failed to connect database in worker:", error.message);
  process.exit(1);
}


/** Plan Levels Mapping */
const PLAN_LEVELS = {
  1: 5,
  2: 10,
  3: 20,
  4: 40,
  5: 80,
  6: 160,
  7: 320,
  8: 640,
  9: 1280,
  10: 2560,
};

/**
 * Job Data:
 * {
 *   nodeId: "ObjectId of joining node",
 *   userId: "user who joined or upgraded",
 *   level: current level joined (1–10)
 * }
 */
const worker = new Worker(
  "binaryQueue",
  async (job) => {
    const { nodeId, userId, level } = job.data;
    console.log("Processing Binary Job:", { userId, level });

    const joiningAmount = PLAN_LEVELS[level] || 0;
    if (!joiningAmount) return { ok: false, msg: "Invalid plan level" };

    // Get joining node to walk uplines
    const joiningNode = await BinaryUser.findById(nodeId);
    if (!joiningNode) return { ok: false, msg: "Node not found" };

    // Walk uplines (10 levels max)
    let currentPos = Math.floor(joiningNode.position / 2);
    let depth = 1;

    while (currentPos >= 1 && depth <= 10) {
      const upline = await BinaryUser.findOne({ position: currentPos });
      if (!upline) break;

      // Initialize map if empty
      if (!upline.activeDownlines) upline.activeDownlines = new Map();

      // Count how many downlines joined at this level
      const currentCount = upline.activeDownlines.get(String(level)) || 0;
      const newCount = currentCount + 1;
      upline.activeDownlines.set(String(level), newCount);

      // Auto-upgrade or credit income logic
      if (newCount === 2) {
        // 🔹 First 2 downlines → Upgrade to next level
        if (upline.currentPlanLevel < 10) {
          upline.currentPlanLevel += 1;
          console.log(
            `User ${upline.userId} auto-upgraded to level ${upline.currentPlanLevel}`
          );
        }
      } else if (newCount > 2) {
        // 🔹 Remaining downlines → Give income to this upline’s upline
        const incomeAmount = joiningAmount;
        await creditToWallet(
          upline.userId,
          incomeAmount,
          "binary_profit",
          { fromUserId: userId, level }
        );
        console.log(
          `User ${upline.userId} earned $${incomeAmount} from downline level ${level}`
        );
      }

      await upline.save();

      currentPos = Math.floor(currentPos / 2);
      depth++;
    }

    return { ok: true };
  },
  { connection: redis }
);

worker.on("completed", (job) =>
  console.log("✅ Binary job completed:", job.id)
);
worker.on("failed", (job, err) =>
  console.error("❌ Binary job failed:", err.message)
);

console.log("🚀 Binary worker started successfully");