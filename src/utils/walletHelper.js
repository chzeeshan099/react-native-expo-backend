// src/utils/walletHelper.js
import Wallet from "../modules/wallet/model.js";
import Transaction from "../modules/transaction/model.js";
import UserStackingPlan from "../modules/stacking/userStackingPlan.js";
import mongoose from "mongoose";

function toObjectId(id) {
  if (!id) return null;
  return mongoose.Types.ObjectId.isValid(id)
    ? new mongoose.Types.ObjectId(id)
    : id;
}

export async function creditToWalletAndPlan(
  userId,
  amount,
  type = "binary_income",
  meta = {}
) {
  if (!amount || amount <= 0) return null;
 

  const uid = toObjectId(userId);
  const fromUid = meta.fromUserId ? toObjectId(meta.fromUserId) : null;

  console.log(`creditToWalletAndPlan: user=${uid}, fromUid=${fromUid} amount=${amount}, type=${type}  usedInPlans=${usedInPlans}, remainingAmount=${remainingAmount}`);

  let remainingAmount = amount; // 🔥 amount jo abhi stack plans me adjust hogi
  let usedInPlans = 0;          // 🔥 jitni amount actually plans me gayi

  // 🔥 1) Plans ko oldest-first adjust karna
  let plans = await UserStackingPlan.find({
    userId: uid,
    completed: false,
    isPurchased: true,
  }).sort({ purchasedAt: 1 });

  for (let plan of plans) {
    if (remainingAmount <= 0) break;

    const remainingPlanNeed =
      (plan.totalEarning || 0) - (plan.earned || 0);

    if (remainingPlanNeed <= 0) continue;

    const creditAmount = Math.min(remainingAmount, remainingPlanNeed);

    // Add to plan
    plan.earned += creditAmount;
    if (plan.earned >= plan.totalEarning) {
      plan.completed = true;
      plan.isPurchased = false;
    }

    await plan.save();

    remainingAmount -= creditAmount;
    usedInPlans += creditAmount;
  }
  // 🔥 2) Wallet Update Logic
  const walletUpdate = {
    $inc: {
      balance: usedInPlans,      // sirf wo amount jo plans me use hui
      binaryIncome: usedInPlans,      // total income record
    },
    $push: {
      transactions: {
        type,
        amount: usedInPlans,     // wallet me add hone wali amount
        date: new Date(),
        meta,
      },
    },
  };

  // 🔥 3) Agar kuch amount bach gai (plan me adjust nahi hui)
  if (remainingAmount > 0) {
    walletUpdate.$inc.lossIncome = remainingAmount; // loss me add
  }

  // wallet create/update
  const wallet = await Wallet.findOneAndUpdate(
    { user: uid },
    walletUpdate,
    { upsert: true, new: true }
  );

  // 🔥 4) Transaction Record
  await Transaction.create({
    userId: uid,
    fromUserId: fromUid,
    type,
    level: meta.level || null,
    amount: usedInPlans,
    note: remainingAmount > 0 ? `Lost: ${remainingAmount}` : null,
    createdAt: new Date(),
  });

  return wallet;
}