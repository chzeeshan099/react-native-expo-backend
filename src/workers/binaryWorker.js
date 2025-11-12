// import { Worker, QueueScheduler } from "bullmq";
import pkg from "bullmq";
const { Worker , QueueScheduler } = pkg;
import redis from "../queues/redis.js";
import BinaryUser from "../modules/binary/model.js";
import UserStackingPlan from "../modules/stacking/userStackingPlan.js";
import { creditToWallet } from "../utils/walletHelper.js";

// Ensure scheduler so repeat jobs work fine
// new QueueScheduler("binaryQueue", { connection: redis });

/**
 * Worker: process binary income distribution
 * Urdu: Jab koi user ka new binary node lagta hai,
 * ye worker 10 upline levels tak unko income deta hai.
 */
const binaryWorker = new Worker(
  "binaryQueue",
  async (job) => {
    const { position, userId, amount, planLevel } = job.data;

    let currentPos = Math.floor(position / 2);
    let depth = 1;

    while (currentPos >= 1 && depth <= 10) {
      const parentNode = await BinaryUser.findOne({ position: currentPos });
      if (!parentNode) break;

      const parentPlan = await UserStackingPlan.findOne({
        userId: parentNode.userId,
        isPurchased: true,
        completed: false,
      }).sort({ purchasedAt: 1 });

      if (parentPlan) {
        const remaining = parentPlan.totalEarning - parentPlan.earned;
        const creditAmount = Math.min(amount, remaining);

        if (creditAmount > 0) {
          parentPlan.earned += creditAmount;
          if (parentPlan.earned >= parentPlan.totalEarning) parentPlan.completed = true;
          await parentPlan.save();

          await creditToWallet(parentNode.userId, creditAmount, "binary_profit", {
            fromUserId: userId,
            level: planLevel,
          });
        }
      }

      currentPos = Math.floor(currentPos / 2);
      depth++;
    }

    return { ok: true };
  },
  { connection: redis }
);

binaryWorker.on("completed", (job) =>
  console.log(`✅ Binary job done for position ${job.data.position}`)
);
binaryWorker.on("failed", (job, err) =>
  console.error(`❌ Binary job failed ${job.id}:`, err.message)
);

console.log("🚀 Binary Worker running...");
