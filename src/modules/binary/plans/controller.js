import Plan from "./Plan_model.js";
import UserPlan from "./UserPlan_model.js";
import Wallet from "../../wallet/model.js";
// import { handleBuyPlan } from "../service.js";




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


// Buy a plan and add user to binary
export const buyPlan = async (req, res) => {
  try {
    console.log("Buy plan request received:", req.body);

    const userId = req.params.userId;
    console.log("UserID from params:", userId);

    const planIds = req.body; // Array of plan IDs
    console.log("Plan IDs to buy:", planIds);

    if (!Array.isArray(planIds) || planIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide at least one plan ID to buy.",
      });
    }

    // ✅ Get all requested plans (sorted by level)
    const requestedPlans = await Plan.find({ _id: { $in: planIds }, isActive: true }).sort({ level: 1 });
  console.log("Requested Plans fetched:", requestedPlans);
    if (requestedPlans.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid or inactive plan IDs provided.",
      });
    }

    // ✅ Get user's already purchased plans
    const userPlans = await UserPlan.find({ userId }).populate("planId");
    console.log("User's already purchased plans:", userPlans);
    const ownedLevels = userPlans.map((p) => p.planId.level);
    console.log("User's owned plan levels:", ownedLevels);

    // ✅ Prevent rebuying
    const alreadyOwned = requestedPlans.filter((p) => ownedLevels.includes(p.level));
    console.log("Already owned requested plans:", alreadyOwned);
    if (alreadyOwned.length > 0) {
      return res.status(400).json({
        success: false,
        message: `You already own plan(s): ${alreadyOwned.map((p) => p.level).join(", ")}`,
      });
    }

    // ✅ Find user's current highest level
    const highestOwned = ownedLevels.length > 0 ? Math.max(...ownedLevels) : 0;
    const nextRequiredLevel = highestOwned + 1;

    // ✅ Check sequence (no skipping)
    const firstRequestedLevel = requestedPlans[0].level;
    if (firstRequestedLevel !== nextRequiredLevel) {
      return res.status(400).json({
        success: false,
        message: `Please buy plans in correct order. You must start from level ${nextRequiredLevel}.`,
      });
    }

    // ✅ Check if all requested plans are continuous sequence
    const levels = requestedPlans.map((p) => p.level);
    for (let i = 1; i < levels.length; i++) {
      if (levels[i] !== levels[i - 1] + 1) {
        return res.status(400).json({
          success: false,
          message: `Plans must be bought in consecutive order (found gap between level ${levels[i - 1]} and ${levels[i]}).`,
        });
      }
    }

    // ✅ Sequentially create user plans
    const results = [];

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

      await new Promise((resolve) => setTimeout(resolve, 300)); // small delay for DB consistency
    }

    return res.status(200).json({
      success: true,
      message: "All plans purchased successfully.",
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