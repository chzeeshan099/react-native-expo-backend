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

    const { plansToBuy } = req.body;

    if (!plansToBuy || !Array.isArray(plansToBuy) || plansToBuy.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide plans to buy.",
      });
    }

    const results = [];

    // ✅ Run each plan sequentially to maintain order
    for (const planItem of plansToBuy) {
      // const result = await handleBuyPlan({
      //   userId,
      //   planId: planItem.planId,
      //   clientAmount: planItem.clientAmount,
      //   paymentId: planItem.paymentId || null,
      // });
            console.log("Plan purchase result:", result);


      results.push(result);
      await new Promise((resolve) => setTimeout(resolve, 300)); // small wait for DB commit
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