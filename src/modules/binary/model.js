import mongoose from "mongoose";

const userPlanSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  plan: { type: mongoose.Schema.Types.ObjectId, ref: "Plan", required: true },
  amount: { type: Number, required: true },
  status: {
    type: String,
    enum: ["active", "completed"],
    default: "active"
  },
  startedAt: { type: Date, default: Date.now },
  completedAt: { type: Date, default: null }
}, { timestamps: true });

export default mongoose.model("UserPlan", userPlanSchema);
