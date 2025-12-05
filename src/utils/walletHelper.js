// src/utils/walletHelper.js
import Wallet from "../modules/wallet/model.js";
import Transaction from "../modules/transaction/model.js";
import UserStackingPlan from "../modules/stacking/userStackingPlan.js";
import mongoose from "mongoose";

// DEBUG COUNTERS

function toObjectId(id) {
  if (!id) return null;
  return mongoose.Types.ObjectId.isValid(id)
    ? new mongoose.Types.ObjectId(id)
    : id;
}

/**
 * Credit amount to user's stacking plans (oldest-first) and wallet.
 * - Atomic $inc used on plan.earned to handle high concurrency
 */
export async function creditToWalletAndPlan(
  userId,
  amount,
  type = "binary_income",
  meta = {}
) {
  if (!amount || amount <= 0) return null;


  const uid = toObjectId(userId);
  const fromUid = meta.fromUserId ? toObjectId(meta.fromUserId) : null;

  let remaining = amount;
  let usedInPlan = 0;
  console.log(`Crediting amount ${amount} to user ${uid}, remaining ${remaining}`);

  // Get active plans oldest-first
  const plans = await UserStackingPlan.find({
    userId: uid,
    isPurchased: true,
    completed: false,
  }).sort({ purchasedAt: 1 });

  for (const plan of plans) {
    if (remaining <= 0) break;

    // Atomic update: plan.earned = min(totalEarning, earned + credit)
    const planDoc = await UserStackingPlan.findOne({ _id: plan._id });
    const need = (planDoc.totalEarning || 0) - (planDoc.earned || 0);
    if (need <= 0) continue;

    const add = Math.min(remaining, need);

    // Atomic $inc with $min logic
    const updatedPlan = await UserStackingPlan.findOneAndUpdate(
      { _id: plan._id, earned: { $lt: plan.totalEarning } },
      { $inc: { earned: add } },
      { new: true }
    );

    console.log(
      `Plan ${plan._id} credited ${add}, earned now: ${updatedPlan.earned}/${updatedPlan.totalEarning}`
    );

    // Mark complete if reached totalEarning
    if (updatedPlan.earned >= updatedPlan.totalEarning) {
      await UserStackingPlan.findByIdAndUpdate(plan._id, {
        $set: { completed: true, isPurchased: false },
      });
    }

    remaining -= add;
    usedInPlan += add;
  }

  console.log(`Total credited to plans: ${usedInPlan}, leftover: ${remaining}`);

  // Wallet update (atomic)
  const walletUpdate = {
    $inc: { balance: usedInPlan, binaryIncome: usedInPlan },
    $push: { transactions: { type, amount: usedInPlan, date: new Date(), meta } },
  };

  if (remaining > 0) walletUpdate.$inc.lossIncome = remaining;

  const wallet = await Wallet.findOneAndUpdate(
    { user: uid },
    walletUpdate,
    { new: true, upsert: true }
  );

  // Transaction record
  await Transaction.create({
    userId: uid,
    fromUserId: fromUid,
    type,
    level: meta.level || null,
    amount: usedInPlan,
    txHash: null,
    note: remaining > 0 ? `Lost: ${remaining}` : null,
    createdAt: new Date(),
  });

  console.log(`Wallet updated: balance=${wallet.balance}, binaryIncome=${wallet.binaryIncome}`);

  return wallet;
}

export default creditToWalletAndPlan;