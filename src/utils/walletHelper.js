// src/utils/walletHelper.js
import Wallet from "../modules/wallet/model.js";
import Transaction from "../modules/transaction/model.js";
import UserStackingPlan from "../modules/stacking/userStackingPlan.js";
import mongoose from "mongoose";

/**
 * Safely convert userId to ObjectId if needed
 */
function toObjectId(id) {
  if (!id) return null;
  return mongoose.Types.ObjectId.isValid(id) ? new mongoose.Types.ObjectId(id) : id;
}

/**
 * creditToWalletAndPlan:
 * - Credits amount to wallet.balance + binaryIncome
 * - Applies to earliest active stacking plan (isPurchased && !completed)
 *
 * meta: { fromPosition, level, fromUserId, txHash }
 */
export async function creditToWalletAndPlan(userId, amount, type = "binary_income", meta = {}) {
  if (!amount || amount <= 0) return null;

  const uid = toObjectId(userId);
  const fromUid = meta.fromUserId ? toObjectId(meta.fromUserId) : null;

  // Credit wallet atomically (create if missing)
  const wallet = await Wallet.findOneAndUpdate(
    { user: uid },
    {
      $inc: { balance: amount, binaryIncome: amount },
      $push: { transactions: { type, amount, date: new Date(), meta } },
    },
    { upsert: true, new: true }
  );

  // Consume against earliest stacking plan
  const plan = await UserStackingPlan.findOne({
    userId: uid,
    completed: false,
    isPurchased: true,
  }).sort({ purchasedAt: 1 });

  if (plan) {
    const remaining = Math.max(0, (plan.totalEarning || 0) - (plan.earned || 0));
    const creditAmount = Math.min(amount, remaining);
    if (creditAmount > 0) {
      plan.earned = (plan.earned || 0) + creditAmount;
      if (plan.earned >= plan.totalEarning) {
        plan.completed = true;
        plan.isPurchased = false;
      }
      await plan.save();
    }
  }

  // Create transaction safely
  await Transaction.create({
    userId: uid,
    fromUserId: fromUid,
    type,
    level: meta.level || null,
    amount,
    txHash: meta.txHash || null,
    createdAt: new Date(),
  });

  return wallet;
}
