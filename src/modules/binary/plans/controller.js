import Plan from "./Plan_model.js";
import UserPlan from "./UserPlan_model.js";
import Wallet from "../../wallet/model.js";
import { handleBuyPlan } from "../service.js";




// get all planes  
export const getAllPlans = async (req, res) => {
  try {
    console.log("Fetching all plans...");
    const plans = await Plan.find().sort({ level: 1 });
    console.log("✅ Fetched all plans:", plans);
    res.json({ success: true, plans });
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
      return res.status(400).json({ success: false, message: "No plans provided" });
    }
    console.log("plansToBuyplansToBuy", plansToBuy);

    const results = [];
    for (const planItem of plansToBuy) {
      const result = await handleBuyPlan({
        userId,
        planId: planItem.planId,
        clientAmount: planItem.clientAmount,
        paymentId: planItem.paymentId || null,
      });
      results.push(result);
    }

    res.json({ success: true, data: results });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
};