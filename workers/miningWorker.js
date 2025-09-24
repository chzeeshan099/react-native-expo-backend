
import "dotenv/config.js";
import mongoose from "mongoose";
import connectDB from "../src/config/db.js";
import User from "../src/modules/auth/users/model.js";
import Transaction from "../src/modules/transaction/model.js";
import Agenda from "agenda";

const REF_PERCENT_PER_LEVEL = Array(15).fill(0.01);
console.log("Agenda worker started...");
await connectDB();
console.log("✅ MongoDB connected for Agenda worker");

const agenda = new Agenda({ db: { address: process.env.MONGO_URI } });

agenda.define("referralBonus", async (job) => {
  const { minerId, amount } = job.attrs.data;
  console.log(`👷 Processing referralBonus job: minerId=${minerId}, amount=${amount}`);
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
            console.log(`💸 Level ${level} bonus for upline ${upline._id}: ${bonus}`);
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
    console.log(`✅ referralBonus job completed`);
  } catch (err) {
    console.error(`❌ Error processing referralBonus job:`, err);
  }
});

agenda.on('ready', async () => {
  console.log('Agenda is ready and starting to process jobs...');
  await agenda.start();
});

agenda.on('error', (err) => {
  console.error('Agenda error:', err);
});