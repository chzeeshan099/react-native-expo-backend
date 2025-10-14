import mongoose from "mongoose";

const userPlanSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: "Plan", required: true },
  isActive: { type: Boolean, default: true },
  purchasedAt: { type: Date, default: Date.now },
  totalIncome: { type: Number, default: 0 }, // Track total income received from this plan
  remainingIncome: { type: Number, default: 0 }, // Track remaining income to be released
  teamCount: { type: Number, default: 0 }, // Number of team members under this plan
  lastDailyRelease: { type: Date }, // Track last daily income release
  autoUpgraded: { type: Boolean, default: false }, // Whether this plan was auto upgraded
  currentLevel: { type: Number, required: true }, // Current level of the plan
  nextUpgradeAt: { type: Number }, // Team count needed for next upgrade
  uplineEarnings: [
    {
      // Track earnings distributed to uplines
      uplineId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      amount: Number,
      level: Number,
      date: { type: Date, default: Date.now },
    },
  ],
});

// Optional meta to store payment identifiers and other purchase metadata
userPlanSchema.add({ meta: { type: Object, default: {} } });

// Index for faster queries
userPlanSchema.index({ userId: 1, planId: 1 });
userPlanSchema.index({ isActive: 1 });

export default mongoose.model("UserPlan", userPlanSchema);
