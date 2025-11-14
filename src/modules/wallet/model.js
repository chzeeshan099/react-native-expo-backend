import mongoose from "mongoose";
const txSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: [
      "upgrade",
      "profit",
      "direct",
      "binary_match",
      "binary_profit",
      "direct_daily",
      "credit",
      "loss_daily",
      "mining_commission",
      "staking",
      "binary_income",
    ],
    required: true,
  },
  amount: { type: Number, required: true },
  date: { type: Date, default: Date.now },
  meta: { type: Object, default: {} },
});
const roundTo8 = (v) => {
  if (typeof v !== "number" || isNaN(v)) return 0;
  return parseFloat(v.toFixed(8));
};
// Wallet.js
const walletSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", unique: true },
    miningEarnings: { type: Number, default: 0.0, set: roundTo8 },
    referralEarnings: { type: Number, default: 0.0, set: roundTo8 },
    todayMiningCommissionEarning: { type: Number, default: 0.0, set: roundTo8 },
    yesterdayMiningCommissionEarning: {
      type: Number,
      default: 0.0,
      set: roundTo8,
    },
    yesterdayMiningCommissionLoss: {
      type: Number,
      default: 0.0,
      set: roundTo8,
    },
    balance: { type: Number, default: 0.0, set: roundTo8 },
    stakingAmount: { type: Number, default: 10.0, set: roundTo8 },
    todayIncome: { type: Number, default: 0.0, set: roundTo8 },
    totalDeposit: { type: Number, default: 0.0, set: roundTo8 },
    totalWithdraw: { type: Number, default: 0.0, set: roundTo8 },
    binaryIncome: { type: Number, default: 0.0, set: roundTo8 },
    gamingIncome: { type: Number, default: 0.0, set: roundTo8 },
    lossIncome: { type: Number, default: 0.0, set: roundTo8 },
    todayIncomeDate: { type: Date, default: () => new Date() },
    transactions: [txSchema],
  },
  { timestamps: true }
);

export default mongoose.model("Wallet", walletSchema);
