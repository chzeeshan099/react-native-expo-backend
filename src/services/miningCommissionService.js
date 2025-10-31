import User from "../modules/auth/users/model.js";
import Transaction from "../modules/transaction/model.js";
import wallet from "../modules/wallet/model.js";
import UserStackingPlan from "../modules/stacking/userStackingPlan.js";

// Referral percentage per level (in % form)
const REF_PERCENT_PER_LEVEL = [
  10, // Level 1
  10, // Level 2
  10, // Level 3
  10, // Level 4
  10, // Level 5
  10, // Level 6
  10, // Level 7
  10, // Level 8
  10, // Level 9
  10, // Level 10
];
// const REF_PERCENT_PER_LEVEL = [
//   2, // Level 1
//   1, // Level 2
//   0.5, // Level 3
//   0.2, // Level 4
//   0.2, // Level 5
//   0.2, // Level 6
//   0.2, // Level 7
//   0.2, // Level 8
//   0.2, // Level 9
//   0.2, // Level 10
// ];

export const distributeCommission = async (userId, amount) => {
  try {
    console.log(amount, "amountttt");
    console.log(`💰 Distributing commission for user ${userId}`);

    const user = await User.findById(userId).populate("wallet");
    console.log(user, "usersieur");
    if (!user || !user.referredBy) return;

    let upliner = user.referredBy;
    console.log(upliner, "uplinerrrrr");
    let level = 1;

    while (upliner && level <= 10) {
      let upline = await User.findById(upliner).populate("wallet");
      console.log(upline, "uplineer");
      if (!upline || !upline.wallet) {
        console.error(
          `❌ Upline or wallet not found for user ${userId} at level ${level}`
        );
        const next = await User.findById(upliner);
        upliner = next?.referredBy;
        level++;
        continue;
      }

      console.log("test66666");

      // Find upline's purchase record for THIS level
      const purchase = await UserStackingPlan.findOne({
        userId: upline._id,
        level: level,
        isPurchased: true,
      });

      console.log(purchase, "upline_purchase_record");

      if (purchase) {
        // Get percentage and convert to decimal
        const percent = (REF_PERCENT_PER_LEVEL[level - 1] || 0) / 100;
        console.log(percent, "percent_value");

        // Calculate bonus in decimal form
        const bonus = +(amount * percent).toFixed(8);
        console.log(bonus, "bonus_amount");

        if (bonus > 0) {
          // ensure plan hasn't been fully earned already
          const remaining =
            purchase.totalEarning +
            (purchase.lossAmount || 0) -
            (purchase.earned || 0);

          if (upline.status === "active") {
            if (remaining <= 0) {
              console.log(
                `ℹ️ Upline ${upline._id} level ${level} already completed earnings.`
              );
            } else {
              // actual credit is min(bonus, remaining)
              const credit = Math.min(bonus, remaining);
              console.log(credit, "credit_amount");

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

              // if purchase now reached/exceeded totalEarning, mark stop
              if (purchase.earned >= purchase.totalEarning) {
                purchase.earned = purchase.totalEarning; // clamp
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
                userId: upliner,
                amount: credit,
                type: "mining_commession",
              });
            }
          } else {
            // If status is not active, add to lossAmount
            purchase.lossAmount = (purchase.lossAmount || 0) + bonus;
            await purchase.save();
          }
        }
      }

      const next = await User.findById(upliner);
      upliner = next?.referredBy;
      level++;
    }
  } catch (error) {
    console.error("Error in distributeCommission:", error);
    throw error;
  }
};
