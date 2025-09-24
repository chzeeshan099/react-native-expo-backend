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
  "miningReferralBonusQueue",
  async (job) => {
    console.log(`👷 Processing job: ${job.id}`);
    const { minerId, amount } = job.data;
    console.log(`Miner ID: ${minerId}, Amount: ${amount}`);
    try {
      let current = await User.findById(minerId);
      if (!current) {
        console.error(`❌ Miner not found: ${minerId}`);
        return;
      }
      let level = 1;
      while (current?.referredBy && level <= 15) {
        let upline;
        try {
          upline = await User.findById(current.referredBy);
        } catch (err) {
          console.error(`❌ Error finding upline (level ${level}):`, err);
          break;
        }
        if (!upline) {
          console.error(`❌ Upline not found for user ${current._id} at level ${level}`);
          break;
        }
        if (upline.status === "active") {
          const bonus = +(amount * (REF_PERCENT_PER_LEVEL[level - 1] || 0)).toFixed(8);
          if (bonus > 0) {
            try {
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
              await Transaction.create({
                userId: upline._id,
                fromUserId: minerId,
                type: "referral",
                level,
                amount: bonus,
              });
              console.log(`💸 Level ${level} bonus sent to ${upline._id}`);
            } catch (err) {
              console.error(`❌ Error updating upline wallet or creating transaction (level ${level}):`, err);
            }
          } else {
            console.log(`ℹ️ Bonus for level ${level} is zero, skipping.`);
          }
        } else {
          console.log(`ℹ️ Upline ${upline._id} at level ${level} is not active.`);
        }
        current = upline;
        level++;
      }
      console.log(`✅ Job ${job.id} completed`);
    } catch (err) {
      console.error(`❌ Error processing job ${job.id}:`, err);
    }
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