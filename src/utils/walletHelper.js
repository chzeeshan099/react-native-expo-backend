// src/utils/walletHelper.js
import Wallet from "../modules/wallet/model.js";
import Transaction from "../modules/transaction/model.js";
import UserStackingPlan from "../modules/stacking/userStackingPlan.js";
import mongoose from "mongoose";

/**
 * creditToWalletAndPlan:
 * - Credits amount to wallet.balance + binaryIncome
 * - Finds earliest active stacking plan (isPurchased && !completed) for this user
 *   and applies as much of the amount as needed to mark that plan's earned.
 *
 * meta: { fromPosition, level, fromUserId, txHash }
 */
export async function creditToWalletAndPlan(userId, amount, type = "binary_income", meta = {}) {
  if (!amount || amount <= 0) return null;

  const userObjectId = (() => {
    try {
      return new mongoose.Types.ObjectId(userId);
    } catch {
      // If it's already an ObjectId or invalid, fall back to original
      return userId;
    }
  })();

  // credit wallet atomically
  const wallet = await Wallet.findOneAndUpdate(
    { user: userObjectId },
    {
      $inc: { balance: amount, binaryIncome: amount },
      $push: { transactions: { type, amount, date: new Date(), meta } }
    },
    { upsert: true, new: true }
  );

  // consume against earliest stacking plan
  const plan = await UserStackingPlan.findOne({
    userId: userObjectId,
    completed: false,
    isPurchased: true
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

  await Transaction.create({
    userId: userObjectId,
    fromUserId: meta.fromUserId ? (() => {
      try { return new mongoose.Types.ObjectId(meta.fromUserId); } catch { return meta.fromUserId; }
    })() : null,
    type,
    level: meta.level || null,
    amount,
    txHash: meta.txHash || null,
    createdAt: new Date()
  });

  return wallet;
}
