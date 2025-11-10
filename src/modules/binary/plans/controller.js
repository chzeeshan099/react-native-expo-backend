import Plan from "./Plan_model.js";
import UserPlan from "./UserPlan_model.js";
import Wallet from "../../wallet/model.js";
// import { handleBuyPlan } from "../service.js";
import BinaryUser from "../model.js";
import mongoose from "mongoose";






// get all planes  
export const getAllPlans = async (req, res) => {
  try {
    console.log("Fetching all plans...");
    const userId = req.params.userId;
    if (!userId) {
      return res.status(400).json({ success: false, message: "userId query parameter is required" });
    }
    const plans = await Plan.find().sort({ level: 1 });
    let purchasedPlanIds = [];
    if (userId) {
      const userPlans = await UserPlan.find({ userId }).select('planId');
      purchasedPlanIds = userPlans.map(up => up.planId.toString());
    }
    // Add isPurchased flag to each plan
    const plansWithStatus = plans.map(plan => ({
      ...plan.toObject(),
      isPurchased: purchasedPlanIds.includes(plan._id.toString())
    }));
    console.log("✅ Fetched all plans:", plansWithStatus);
    res.json({ success: true, plans: plansWithStatus });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Helper function to find next available binary position
async function getNextBinaryPosition() {
  const lastUser = await BinaryUser.findOne().sort({ position: -1 }).lean();
  return lastUser ? lastUser.position + 1 : 1;
}

// Buy a plan and add user to binary
export const buyPlan = async (req, res) => {
  try {
    console.log("🛒 Buy plan request:", req.body);

    const userId = req.params.userId;
    if (!userId) {
      return res.status(400).json({ success: false, message: "Missing userId parameter." });
    }

    const planIds = req.body; // Array of plan IDs
    if (!Array.isArray(planIds) || planIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one plan ID to buy.",
      });
    }

    // ✅ Fetch all requested plans
    const requestedPlans = await Plan.find({ _id: { $in: planIds }, isActive: true }).sort({ level: 1 });
    if (requestedPlans.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid or inactive plan IDs.",
      });
    }

    // ✅ Fetch user's purchased plans
    const userPlans = await UserPlan.find({ userId }).populate("planId");
    const ownedLevels = userPlans.map((p) => p.planId.level);

    // ✅ Prevent rebuy
    const alreadyOwned = requestedPlans.filter((p) => ownedLevels.includes(p.level));
    if (alreadyOwned.length > 0) {
      return res.status(400).json({
        success: false,
        message: `You already own plan(s): ${alreadyOwned.map((p) => p.level).join(", ")}`,
      });
    }

    // ✅ Ensure sequence
    const highestOwned = ownedLevels.length > 0 ? Math.max(...ownedLevels) : 0;
    const nextRequiredLevel = highestOwned + 1;
    const firstRequestedLevel = requestedPlans[0].level;
    if (firstRequestedLevel !== nextRequiredLevel) {
      return res.status(400).json({
        success: false,
        message: `You must buy plans in correct order. Start from level ${nextRequiredLevel}.`,
      });
    }

    // ✅ Create UserPlans and Binary entry if needed
    const results = [];

    // Step 1️⃣ — Check if BinaryUser already exists for this user
    let existingBinary = await BinaryUser.findOne({ userId });

    if (!existingBinary) {
      const position = await getNextBinaryPosition();

      existingBinary = await BinaryUser.create({
        userId: new mongoose.Types.ObjectId(userId),
        position,
        hasPaid: true,
        level: 1,
        packageAmount: requestedPlans[0].price,
      });

      console.log(`🌱 BinaryUser created for ${userId} at position ${position}`);
    } else {
      console.log(`⚙️ BinaryUser already exists for ${userId} (position ${existingBinary.position})`);
    }

    // Step 2️⃣ — Create UserPlan entries
    for (const plan of requestedPlans) {
      const newUserPlan = await UserPlan.create({
        userId,
        planId: plan._id,
        currentLevel: plan.level,
        totalIncome: 0,
        remainingIncome: plan.maxIncome,
      });

      results.push({
        planId: plan._id,
        level: plan.level,
        message: `✅ Plan ${plan.level} purchased successfully.`,
      });

      console.log(`✅ User ${userId} purchased Plan Level ${plan.level}`);
    }

    return res.status(200).json({
      success: true,
      message: "Plan(s) purchased and binary user updated successfully.",
      results,
    });
  } catch (error) {
    console.error("❌ buyPlan error:", error);
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to buy plan(s)",
    });
  }
};