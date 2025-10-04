import mongoose from "mongoose";

const userPlanSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: "Plan", required: true },
  isActive: { type: Boolean, default: true },
  purchasedAt: { type: Date, default: Date.now }
});

export default mongoose.model("UserPlan", userPlanSchema);
