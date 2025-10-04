import mongoose from "mongoose";

const planSchema = new mongoose.Schema({
  level: { type: Number, required: true, unique: true },
  name: { type: String, required: true },
  teamMembers: { type: String, required: true },
  totalIncome: { type: String, required: true },
  upgrade: { type: String, required: true },
  netProfit: { type: String, required: true },
  loss: { type: String, required: true },
  directMembers: { type: Number, required: true },
});

const Plan = mongoose.model("Plan", planSchema);
export default Plan;
