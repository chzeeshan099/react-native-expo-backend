import "dotenv/config.js";
import "../src/config/redis.js"; // just to init Redis logs
import { Worker } from "bullmq";
import mongoose from "mongoose";
import redis from "../src/config/redis.js";
import User from "../src/modules/auth/users/model.js";
import Transaction from "../src/modules/transaction/model.js";
// import { io } from "../src/server.js"; // optional, agar socket events send karne ho

const REF_PERCENT_PER_LEVEL = Array(15).fill(0.01);

// Connect to DB
await mongoose.connect(process.env.MONGO_URI);
console.log("✅ Worker connected to MongoDB");

const worker = new Worker(
  "miningReferralBonusQueue",  // Queue name jo MiningReferralQueue.js me hai
  async (job) => {
    console.log(`👷 Processing job: ${job.id}`);
    const { minerId, amount } = job.data;

    let current = await User.findById(minerId);
    let level = 1;
    while (current?.referredBy && level <= 15) {
      const upline = await User.findById(current.referredBy);
      if (!upline) break;

      if (upline.status === "active") {
        const bonus = +(amount * (REF_PERCENT_PER_LEVEL[level - 1] || 0)).toFixed(8);
        if (bonus > 0) {


          // ✅ Reset todayIncome if date changed
          const today = new Date().toDateString();
          const lastDate = upline.wallet.todayIncomeDate
            ? new Date(upline.wallet.todayIncomeDate).toDateString()
            : null;
          if (lastDate !== today) {
            upline.wallet.todayIncome = 0;
            upline.wallet.todayIncomeDate = new Date();
          }
          // ✅ Add referral bonus to todayIncome & wallet
          upline.wallet.referralEarnings += bonus;
          upline.wallet.balance += bonus;
          upline.wallet.todayIncome += bonus;
          await upline.save();
          console.log('upline_wallet_todayIncome', upline.wallet.todayIncome);
          console.log('upline_income_distrbution');
          // Socket update bhej sakte ho (agar aap real-time chaho)
          // if (io) {
          //   io.emit("walletUpdatedUpliners", {
          //     userId: upline._id,
          //     wallet: upline.wallet,
          //   });
          // }

          await Transaction.create({
            userId: upline._id,
            fromUserId: minerId,
            type: "referral",
            level,
            amount: bonus,
          });

          console.log(`💸 Level ${level} bonus sent to ${upline._id}`);
        }
      }
      current = upline;
      level++;
    }

    console.log(`✅ Job ${job.id} completed`);
  },
  {
    connection: redis,
  }
);

worker.on("completed", (job) => {
  console.log(`🎯 Job ${job.id} completed successfully`);
});

worker.on("failed", (job, err) => {
  console.error(`❌ Job ${job?.id} failed:`, err);
});
