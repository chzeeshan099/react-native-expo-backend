import mongoose from "mongoose";

const planSchema = new mongoose.Schema({
  level: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  price: { type: Number, required: true }, // Base price for the level
  teamMembers: { type: Number, required: true }, // Number of team members required for this level
  maxIncome: { type: Number, required: true }, // Maximum income possible from this level
  nextPlanPrice: { type: Number, required: true }, // Amount needed to upgrade to next level
  netProfit: { type: Number, required: true },
  dailyReleaseAmount: { type: Number, default: 2 }, // Daily release amount for remaining members
  levelUpgradeThreshold: { type: Number, required: true }, // Number of members needed for auto upgrade
  uplineDistribution: { type: Number, required: true }, // Which upline level gets the income
  isActive: { type: Boolean, default: true },
  createdAt: { type: Date, default: Date.now },
});

const Plan = mongoose.model("Plan", planSchema);
export default Plan;
