import mongoose from "mongoose";

const userPlanSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  plan: { type: mongoose.Schema.Types.ObjectId, ref: "Plan", required: true },
  status: { type: String, enum: ["active", "completed"], default: "active" },
  purchaseDate: { type: Date, default: Date.now },
  totalEarned: { type: Number, default: 0 },
}, { timestamps: true });

export default mongoose.model("UserPlan", userPlanSchema);