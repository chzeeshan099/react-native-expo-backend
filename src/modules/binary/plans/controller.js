import Plan from "./Plan_model.js";
import UserPlan from "./UserPlan_model.js";
import Wallet from "../../wallet/model.js";

const plans = [
  { name: 'Beginner', teamMembers: 2, totalIncome: 10, upgrade: 10, netProfit: 0, loss: 0, directMembers: 0 },
  { name: 'Influencer', teamMembers: 4, totalIncome: 40, upgrade: 20, netProfit: 20, loss: 0, directMembers: 1 },
  { name: 'Achiever', teamMembers: 8, totalIncome: 160, upgrade: 40, netProfit: 120, loss: 0, directMembers: 5 },
  { name: 'Ambassador', teamMembers: 16, totalIncome: 640, upgrade: 80, netProfit: 560, loss: 0, directMembers: 10 },
  { name: 'Pioneer', teamMembers: 32, totalIncome: 2560, upgrade: 160, netProfit: 2400, loss: 0, directMembers: 10 },
  { name: 'Mentor', teamMembers: 64, totalIncome: 10240, upgrade: 320, netProfit: 9920, loss: 0, directMembers: 20 },
  { name: 'Champion', teamMembers: 128, totalIncome: 40960, upgrade: 640, netProfit: 40320, loss: 0, directMembers: 20 },
  { name: 'Director', teamMembers: 256, totalIncome: 163840, upgrade: 1280, netProfit: 162560, loss: 0, directMembers: 20 },
  { name: 'Titan', teamMembers: 512, totalIncome: 655360, upgrade: 2560, netProfit: 652800, loss: 0, directMembers: 20 },
  { name: 'Icon', teamMembers: 1024, totalIncome: 2621440, upgrade: 5120, netProfit: 2616320, loss: 0, directMembers: 20 },
  { name: 'Legend', teamMembers: 2048, totalIncome: 10485760, upgrade: 10240, netProfit: 10475520, loss: 0, directMembers: 40 },
  { name: 'Emperor', teamMembers: 4096, totalIncome: 41943040, upgrade: 20480, netProfit: 41922560, loss: 0, directMembers: 40 },
  { name: 'Conqueror', teamMembers: 8192, totalIncome: 167772160, upgrade: 40960, netProfit: 167731200, loss: 0, directMembers: 40 },
  { name: 'Chancellor', teamMembers: 16384, totalIncome: 671088640, upgrade: 81920, netProfit: 671006720, loss: 0, directMembers: 40 },
  { name: 'Creator', teamMembers: 32768, totalIncome: 2684354560, upgrade: 163840, netProfit: 2684190720, loss: 0, directMembers: 40 }
];

// save planes in db
export const seedPlansIfEmpty = async () => {
    const count = await Plan.countDocuments();
    if (count === 0) {
        await Plan.insertMany(plans);
        console.log("✅ Default Plans Seeded");
    } else {
        console.log("ℹ️ Plans already exist, skipping seed");
    }
};


// get all planes  
export const getAllPlans = async (req, res) => {
  try {
    const { userId } = req.query; // 👈 frontend se bhejna hoga

    // ✅ Get all plans
    const plans = await Plan.find().sort({ totalIncome: 1 });

    let userPlans = [];
    if (userId) {
      userPlans = await UserPlan.find({ user: userId }).select("plan");
      userPlans = userPlans.map(up => up.plan.toString());
    }

    // ✅ attach purchased info
    const response = plans.map(plan => ({
      ...plan.toObject(),
      isPurchased: userPlans.includes(plan._id.toString())
    }));

    return res.status(200).json({
      success: true,
      message: "All plans fetched",
      data: response
    });

  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};



// ✅ Buy a plan
export const buyPlan = async (req, res) => {
  try {
    const { userId, planId } = req.body;

    const plan = await Plan.findById(planId);
    if (!plan) return res.status(404).json({ success: false, message: "Plan not found" });

    const wallet = await Wallet.findOne({ user: userId });
    if (!wallet || wallet.balance < plan.upgrade) {
      return res.status(400).json({ success: false, message: "Insufficient balance" });
    }

    // Deduct balance
    wallet.balance -= plan.upgrade;
    await wallet.save();

    // Save user plan
    const userPlan = await UserPlan.create({
      user: userId,
      plan: plan._id,
      status: "active",
    });

    return res.json({ success: true, message: "Plan purchased successfully", userPlan });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Server error" });
  }
};