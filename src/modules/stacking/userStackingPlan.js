import mongoose from "mongoose";

const userStackingPlanSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    level: { type: Number, required: true },
    investment: { type: Number, required: true },
    totalEarning: { type: Number, required: true },
    earned: { type: Number, default: 0 },
    lossAmount: { type: Number, required: true },
    isPurchased: { type: Boolean, default: true },
    completed: { type: Boolean, default: false },
    purchasedAt: { type: Date, default: Date.now },
    purchaseCount: { type: Number, default: 0 },
    status: { type: String, enum: ["active", "inActive"], default: "inActive" },
  },
  { timestamps: true }
);

// Add compound index for faster queries
userStackingPlanSchema.index({ userId: 1, level: 1 }, { unique: true });

const UserStackingPlan = mongoose.model(
  "UserStackingPlan",
  userStackingPlanSchema
);
export default UserStackingPlan;
