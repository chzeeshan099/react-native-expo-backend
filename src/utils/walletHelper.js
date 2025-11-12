// utils/walletHelper.js
import Wallet from "../modules/wallet/model.js";
import Transaction from "../modules/transaction/model.js";

/**
 * Credit user's wallet and push transaction
 * Urdu: wallet me paise add kare aur Transaction table me record dale
 */
export async function creditToWallet(userId, amount, type = "binary_profit", meta = {}) {
  if (!amount || amount <= 0) return null;

  // upsert wallet (your Wallet schema uses 'user' field)
  const wallet = await Wallet.findOneAndUpdate(
    { user: userId },
    {
      $inc: { balance: amount, totalDeposit: 0 }, // adjust fields if needed
      $push: { transactions: { type, amount, date: new Date(), meta } },
      $setOnInsert: { user: userId }
    },
    { upsert: true, new: true }
  );

  // Create Transaction record (for history & auditing)
  await Transaction.create({
    userId,
    fromUserId: meta.fromUserId || null,
    type: type === "staking" ? "mining_commession" : "plan_buy", // map types as needed
    level: meta.level || null,
    amount,
    txHash: meta.txHash || null,
    createdAt: new Date(),
  });

  return wallet;
}
