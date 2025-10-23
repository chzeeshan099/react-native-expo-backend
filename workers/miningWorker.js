import "dotenv/config.js";
import mongoose from "mongoose";
import connectDB from "../src/config/db.js";
import User from "../src/modules/auth/users/model.js";
import Transaction from "../src/modules/transaction/model.js";
import UserStackingPlan from "../src/modules/stacking/userStackingPlan.js";
import Agenda from "agenda";
import wallet from "../src/modules/wallet/model.js";

// Referral percentage per level (in % form)
const REF_PERCENT_PER_LEVEL = [
  2, // Level 1
  1, // Level 2
  0.5, // Level 3
  0.2, // Level 4
  0.2, // Level 5
  0.2, // Level 6
  0.2, // Level 7
  0.2, // Level 8
  0.2, // Level 9
  0.2, // Level 10
];

console.log("Agenda worker started...");
await connectDB();
console.log("✅ MongoDB connected for Agenda worker");

const agenda = new Agenda({ db: { address: process.env.MONGO_URI } });

agenda.define("referralBonus", async (job) => {
  console.log("👷 Starting referralBonus job...");
  const { minerId, amount } = job.attrs.data;
  console.log(
    `👷 Processing referralBonus job: minerId=${minerId}, amount=${amount}`
  );
  try {
    let current = await User.findById(minerId).populate("wallet");
    console.log('test11111')
    if (!current) {
      console.error(`❌ Miner not found: ${minerId}`);
      return;
    }
     console.log('test22222')
    if (!current.wallet) {
      console.error(`❌ Wallet not found for miner: ${minerId}`);
      return;
    }
     console.log('test333333')
   
    let level = 1;
    while (current?.referredBy && level <= 10) {
      // Changed from 15 to 10 levels
       console.log('test44444')
      let upline = await User.findById(current.referredBy).populate("wallet");
      if (!upline) {
        console.error(
          `❌ Upline not found for user ${current._id} at level ${level}`
        );
        break;
      }
       console.log('test55555')
      if (!upline.wallet) {
        console.error(
          `❌ Wallet not found for upline ${upline._id} at level ${level}`
        );
        continue;
      }
       console.log('test66666')

      // Find upline's purchase record for THIS level
      const purchase = await UserStackingPlan.findOne({
        userId: upline._id,
        level: level,
        isPurchased: true,
      });
      console.log(purchase, "upline_purchase_record");
      if (purchase && upline.status === "active") {
        // Get percentage and convert to decimal
        const percent = (REF_PERCENT_PER_LEVEL[level - 1] || 0) / 100;

        // Calculate bonus in decimal form
        const bonus = +(amount * percent).toFixed(8);
        console.log(bonus, "bonus_amount");
        if (bonus > 0) {
          // ensure plan hasn't been fully earned already
          const remaining = purchase.totalEarning - (purchase.earned || 0);
          if (remaining <= 0) {
            console.log(
              `ℹ️ Upline ${upline._id} level ${level} already completed earnings.`
            );
          } else {
            // actual credit is min(bonus, remaining)
            const credit = Math.min(bonus, remaining);

            // Reset or update todayIncome as you did elsewhere
            const today = new Date().toDateString();
            const lastDate = upline.wallet.todayIncomeDate
              ? new Date(upline.wallet.todayIncomeDate).toDateString()
              : null;
            if (lastDate !== today) {
              upline.wallet.todayIncome = 0;
              upline.wallet.todayIncomeDate = new Date();
            }

            // credit wallet
            upline.wallet.referralEarnings += credit;
            upline.wallet.balance += credit;
            upline.wallet.todayIncome += credit;

            // update purchase.earned
            purchase.earned = +((purchase.earned || 0) + credit).toFixed(8);

            // if purchase now reached/exceeded totalEarning, mark stop (you can set a flag)
            if (purchase.earned >= purchase.totalEarning) {
              // move residual to lossAmount if desired, or mark complete
              purchase.earned = purchase.totalEarning; // clamp
              // Optionally mark isPurchased false or set a 'completed' flag:
              purchase.completed = true;
              purchase.status = "inActive";
              console.log(
                `✅ Upline ${upline._id} completed earnings for level ${level}`
              );
            }
            console.log(upline.wallet, "upliner_wallet");
            await Promise.all([
              upline.save(),
              upline.wallet.save(),
              purchase.save(),
            ]);

            await Transaction.create({
              userId: upline._id,
              fromUserId: minerId,
              type: "referral",
              level,
              amount: credit,
            });

            console.log(
              `💸 Level ${level} bonus ${credit} sent to ${upline._id}`
            );
          }
        }
      } else {
        // No purchase for this level OR upline not active
        if (!purchase) {
          console.log(
            `ℹ️ Upline ${upline._id} at level ${level} has not purchased level ${level} — skipping.`
          );
        } else if (upline.status !== "active") {
          console.log(
            `ℹ️ Upline ${upline._id} at level ${level} not active — skipping.`
          );
        }
      }

      // go up
      current = upline;
      level++;
    }
    console.log(`✅ referralBonus job completed`);
  } catch (err) {
    console.error(`❌ Error processing referralBonus job:`, err);
  }
});

agenda.on("ready", async () => {
  console.log("Agenda is ready and starting to process jobs...");
  await agenda.start();
});

agenda.on("error", (err) => {
  console.error("Agenda error:", err);
});
