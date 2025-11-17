// models/wallet.js
import mongoose from "mongoose";

/* -----------------------------------------
   ENUM DEFINITIONS (Professionally Structured)
--------------------------------------------*/
export const TRANSACTION_TYPES = {
  UPGRADE: "upgrade",
  PROFIT: "profit",
  DIRECT: "direct",
  BINARY_MATCH: "binary_match",
  BINARY_PROFIT: "binary_profit",
  DIRECT_DAILY: "direct_daily",
  CREDIT: "credit",
  LOSS_DAILY: "loss_daily",
  MINING_COMMISSION: "mining_commission",
  STAKING: "staking",
  BINARY_INCOME: "binary_income",
  GAMING: "gaming",
};

/* -----------------------------------------
   ROUNDING HANDLER (8 decimals)
--------------------------------------------*/
const roundTo8 = (v) => {
  if (typeof v !== "number" || isNaN(v)) return 0;
  return parseFloat(v.toFixed(8));
};

/* -----------------------------------------
   TRANSACTION SCHEMA (Professional)
--------------------------------------------*/
const txSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: Object.values(TRANSACTION_TYPES),
      required: true,
      index: true,
    },

    amount: {
      type: Number,
      required: true,
      set: roundTo8,
    },

    balanceBefore: {
      type: Number,
      default: 0,
      set: roundTo8,
    },

    balanceAfter: {
      type: Number,
      default: 0,
      set: roundTo8,
    },

    meta: {
      type: Object,
      default: {},
    },

    date: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { _id: false }
);

/* -----------------------------------------
   WALLET SCHEMA (Premium Clean Version)
--------------------------------------------*/
const walletSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      unique: true,
      required: true,
      index: true,
    },

    miningEarnings: { type: Number, default: 0, set: roundTo8 },
    referralEarnings: { type: Number, default: 0, set: roundTo8 },

    todayMiningCommissionEarning: {
      type: Number,
      default: 0,
      set: roundTo8,
    },

    yesterdayMiningCommissionEarning: {
      type: Number,
      default: 0,
      set: roundTo8,
    },

    yesterdayMiningCommissionLoss: {
      type: Number,
      default: 0,
      set: roundTo8,
    },

    balance: { type: Number, default: 0, set: roundTo8 },

    stakingAmount: { type: Number, default: 10, set: roundTo8 },

    todayIncome: { type: Number, default: 0, set: roundTo8 },

    totalDeposit: { type: Number, default: 0, set: roundTo8 },
    totalWithdraw: { type: Number, default: 0, set: roundTo8 },

    binaryIncome: { type: Number, default: 0, set: roundTo8 },
    gamingIncome: { type: Number, default: 0, set: roundTo8 },
    lossIncome: { type: Number, default: 0, set: roundTo8 },

    todayIncomeDate: {
      type: Date,
      default: () => new Date(),
    },

    transactions: [txSchema],
  },
  { timestamps: true }
);

/* -----------------------------------------
   INDEX OPTIMIZATION
--------------------------------------------*/
walletSchema.index({ user: 1 });
walletSchema.index({ "transactions.type": 1 });
walletSchema.index({ "transactions.date": -1 });

/* -----------------------------------------
   EXPORT
--------------------------------------------*/
export default mongoose.model("Wallet", walletSchema);
