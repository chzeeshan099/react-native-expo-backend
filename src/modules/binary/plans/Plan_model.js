import mongoose from "mongoose";

const planSchema = new mongoose.Schema({
  name: { type: String, required: true },
  teamMembers: { type: Number, required: true },
  totalIncome: { type: Number, required: true },
  upgrade: { type: Number, required: true },
  netProfit: { type: Number, required: true },
  loss: { type: Number, default: 0 },
  directMembers: { type: Number, required: true },
}, { timestamps: true });

export default mongoose.model("Plan", planSchema);