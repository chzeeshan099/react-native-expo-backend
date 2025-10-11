import Plan from "./Plan_model.js";
import UserPlan from "./UserPlan_model.js";
import Wallet from "../../wallet/model.js";
import { handleBuyPlan } from "../service.js";
import BinaryUser from "../model.js";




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
// Buy a plan and add user to binary (with sequence + duplicate check)
export const buyPlan = async (req, res) => {
  try {
    console.log("Buy plan request received:", req.body);
    const userId = req.params.userId;
    const { plansToBuy } = req.body;

    if (!plansToBuy || !Array.isArray(plansToBuy) || plansToBuy.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "No plans provided" });
    }

    // 🔹 Find binary user info (for current level)
    const userBinary = await BinaryUser.findOne({ userId });
    if (!userBinary) {
      return res
        .status(400)
        .json({ success: false, message: "Binary user not found" });
    }

    const currentLevel = userBinary.level || 1;
    const results = [];

    for (const planItem of plansToBuy) {
      const { planId, clientAmount, paymentId } = planItem;
      const selectedPlan = await Plan.findById(planId);

      if (!selectedPlan) {
        results.push({
          success: false,
          message: `Plan not found for ID ${planId}`,
        });
        continue;
      }

      // 🔹 Check if already purchased
      const alreadyBought = await UserPlan.findOne({ userId, planId });
      if (alreadyBought) {
        results.push({
          success: false,
          message: `You already purchased Plan Level ${selectedPlan.level}`,
        });
        continue;
      }

      // 🔹 Enforce sequence rule (must buy next level only)
      const nextAllowedLevel = currentLevel + 1;
      if (selectedPlan.level > nextAllowedLevel) {
        results.push({
          success: false,
          message: `You must buy plans in sequence. Please buy Level ${nextAllowedLevel} first.`,
        });
        continue;
      }

      // 🔹 Process valid plan buy
      const result = await handleBuyPlan({
        userId,
        planId,
        clientAmount,
        paymentId: paymentId || null,
      });

      console.log("Plan purchase result:", result);
      results.push({ success: true, level: selectedPlan.level, data: result });

      // 🔹 Update current level if needed
      if (selectedPlan.level === nextAllowedLevel) {
        userBinary.level = selectedPlan.level;
        await userBinary.save();
      }
    }

    console.log("✅ All plans processed:", results);
    res.json({ success: true, data: results });
  } catch (err) {
    console.error("❌ buyPlan error:", err);
    res.status(400).json({ success: false, message: err.message });
  }
};
