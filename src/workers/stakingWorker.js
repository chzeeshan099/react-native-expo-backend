// import { Worker, QueueScheduler } from "bullmq";
import pkg from "bullmq";
const { Worker , QueueScheduler } = pkg;
import redis from "../queues/redis.js";
import UserStackingPlan from "../modules/stacking/userStackingPlan.js";
import Wallet from "../modules/wallet/model.js";
import { creditToWallet } from "../utils/walletHelper.js";
import connectDB from "../config/db.js";

await connectDB();
// Queue scheduler ensure repeat jobs run
// new QueueScheduler("stakingQueue", { connection: redis });

/**
 * Worker: daily staking (1%) income release
 * Urdu: Har raat 12 baje ye worker sab active plans ko 1% daily profit deta hai.
 */
const stakingWorker = new Worker(
  "stakingQueue",
  async (job) => {
    const activePlans = await UserStackingPlan.find({
      completed: false,
      isPurchased: true,
    });

    for (const plan of activePlans) {
      const stakingPart = plan.investment * 0.5;
      const daily = Number((stakingPart * 0.01).toFixed(8)); // 1%

      const remaining = plan.totalEarning - plan.earned;
      const creditAmount = Math.min(daily, remaining);

      if (creditAmount <= 0) {
        if (plan.earned >= plan.totalEarning) {
          plan.completed = true;
          await plan.save();
        }
        continue;
      }

      plan.earned += creditAmount;
      if (plan.earned >= plan.totalEarning) plan.completed = true;
      await plan.save();

      await creditToWallet(plan.userId, creditAmount, "staking", { level: plan.level });

      let wallet = await Wallet.findOne({ user: plan.userId });
      if (!wallet) wallet = await Wallet.create({ user: plan.userId });
      wallet.todayIncome = (wallet.todayIncome || 0) + creditAmount;
      await wallet.save();
    }

    console.log(`✅ Staking worker done, processed ${activePlans.length} plans`);
    return { processed: activePlans.length };
  },
  { connection: redis }
);

stakingWorker.on("failed", (job, err) =>
  console.error(`❌ Staking job failed: ${err.message}`)
);

console.log("🌙 Staking Worker running (daily job at 12:00 AM)...");
