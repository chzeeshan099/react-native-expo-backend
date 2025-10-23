import mongoose from "mongoose";

const stackingPlanSchema = new mongoose.Schema(
  {
    levelName: { type: String, required: true },
    level: { type: Number, required: true, unique: true },
    investment: { type: Number, required: true },
    totalEarning: { type: Number, required: true },
    earned: { type: Number, required: true },
    lossAmount: { type: Number, required: true },
    status: { type: String, enum: ["active", "inActive"], default: "inActive" },
    purchaseCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

const StackingPlan = mongoose.model("StackingPlan", stackingPlanSchema);
export default StackingPlan;
