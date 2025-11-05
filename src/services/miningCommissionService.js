// src/services/miningCommissionService.js
import User from "../modules/auth/users/model.js";
import Transaction from "../modules/transaction/model.js";
import Wallet from "../modules/wallet/model.js";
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

// ⚡ Optimized version for batch-safe performance
export const distributeCommissionBatch = async (userId, amount) => {
  try {
    console.log(`💰 Distributing commission for user ${userId}`);

    const user = await User.findById(userId).select("referredBy");
    if (!user?.referredBy) return;

    let upliner = user.referredBy;
    let level = 1;

    // predefine arrays for bulk operations
    const walletOps = [];
    const userPlanOps = [];
    const transactionOps = [];

    while (upliner && level <= 10) {
      const upline = await User.findById(upliner)
        .populate("wallet")
        .lean();

      if (!upline || !upline.wallet) break;

      const purchase = await UserStackingPlan.findOne({
        userId: upline._id,
        level,
        isPurchased: true,
      }).lean();

      if (purchase) {
        const percent = (REF_PERCENT_PER_LEVEL[level - 1] || 0) / 100;
        const bonus = +(amount * percent).toFixed(8);

        if (bonus > 0) {
          const remaining =
            purchase.totalEarning +
            (purchase.lossAmount || 0) -
            (purchase.earned || 0);

          if (remaining > 0) {
            const credit = Math.min(bonus, remaining);

            walletOps.push({
              updateOne: {
                filter: { _id: upline.wallet._id },
                update: {
                  $inc: { todayMiningCommissionEarning: credit },
                  $set: { updatedAt: new Date() },
                },
              },
            });

            userPlanOps.push({
              updateOne: {
                filter: { _id: purchase._id },
                update: {
                  $inc: { earned: credit },
                  $set: {
                    completed:
                      purchase.earned + credit >= purchase.totalEarning,
                    status:
                      purchase.earned + credit >= purchase.totalEarning
                        ? "inActive"
                        : "active",
                  },
                },
              },
            });

            transactionOps.push({
              insertOne: {
                document: {
                  userId: upline._id,
                  amount: credit,
                  type: "mining_commission",
                  createdAt: new Date(),
                },
              },
            });
          }
        }
      }

      // Move to next upliner
      const next = await User.findById(upliner).select("referredBy");
      upliner = next?.referredBy;
      level++;
    }

    // 🧩 Execute all DB operations in parallel (bulk write)
    const tasks = [];
    if (walletOps.length) tasks.push(Wallet.bulkWrite(walletOps, { ordered: false }));
    if (userPlanOps.length)
      tasks.push(UserStackingPlan.bulkWrite(userPlanOps, { ordered: false }));
    if (transactionOps.length)
      tasks.push(Transaction.bulkWrite(transactionOps, { ordered: false }));

    await Promise.all(tasks);

    console.log(`✅ Commission distributed successfully for user ${userId}`);
  } catch (err) {
    console.error("💥 Error in distributeCommissionBatch:", err);
    throw err;
  }
};
