import mongoose from "mongoose";

const planSchema = new mongoose.Schema({
  level: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  teamMembers: { type: Number, required: true },
  totalIncome: { type: Number, required: true },
  upgrade: { type: Number, required: true },
  singleUserUpgradeAmount: { type: Number, required: true },
  netProfit: { type: Number, required: true },
  loss: { type: Number, required: true },
  directMembers: { type: Number, required: true },
});

const Plan = mongoose.model("Plan", planSchema);
export default Plan;
