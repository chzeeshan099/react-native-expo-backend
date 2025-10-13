import mongoose from "mongoose";
import Plan from "./Plan_model.js";
import UserPlan from "./UserPlan_model.js";
import Wallet from "../../wallet/model.js";
// import { handleBuyPlan } from "../service.js";
import BinaryUser from "../model.js";
import UserModel from "../../auth/users/model.js";


// ======================================================
// 🧩 getNextPosition: find next binary tree position
// ======================================================
export async function getNextPosition(session = null) {
  const opts = session ? { session } : {};
  const last = await BinaryUser.findOne({}, null, {
    sort: { position: -1 },
    ...opts,
  });
  return last ? last.position + 1 : 1;
}

// ======================================================
// 🎯 Get All Plans with Purchase Status
// ======================================================
export const getAllPlans = async (req, res) => {
   try {
    console.log("Fetching all plans...");
    const userId = req.params.userId;
    if (!userId) {
      return res
        .status(400)
        .json({
          success: false,
          message: "userId query parameter is required",
        });
    }
    const plans = await Plan.find().sort({ level: 1 });
    let purchasedPlanIds = [];
    if (userId) {
      const userPlans = await UserPlan.find({ userId }).select("planId");
      purchasedPlanIds = userPlans.map((up) => up.planId.toString());
    }
    // Add isPurchased flag to each plan
    const plansWithStatus = plans.map((plan) => ({
      ...plan.toObject(),
      isPurchased: purchasedPlanIds.includes(plan._id.toString()),
    }));
    console.log("✅ Fetched all plans:", plansWithStatus);
    res.json({ success: true, plans: plansWithStatus });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ======================================================
// 💰 Main Plan Buy Logic (Clean, Professional Response)
// ======================================================
// 🧩 Buy plan(s) and handle binary + sequence logic
export const buyPlan = async (req, res) => {
  try {
    console.log("🛒 Buy plan request:", req.body);
    const userId = req.params.userId;
    const { plansToBuy } = req.body;

    if (!plansToBuy || !Array.isArray(plansToBuy) || plansToBuy.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No plans provided",
      });
    }

    // 1️⃣ Fetch user binary info
    let userBinary = await BinaryUser.findOne({ userId });
    if (!userBinary) {
      console.log("🆕 No binary record found — creating base entry...");
      userBinary = await BinaryUser.create({
        userId,
        level: 0,
        packageAmount: 0,
        binaryIncome: 0,
        singleUserUpgradeAmount: 0,
        hasPaid: false,
        position: await getNextPosition(),
      });
    }

    let currentLevel = userBinary.level || 0;

    // 2️⃣ Fetch all plans and sort by level
    const allPlans = await Plan.find().sort({ level: 1 });

    // 3️⃣ Fetch user’s purchased plans
    const existingPlans = await UserPlan.find({ userId }).select("planId").lean();
    const purchasedPlanIds = existingPlans.map((p) => p.planId.toString());

    // 4️⃣ Sort incoming plans by their actual plan level
    const plansWithLevel = plansToBuy
      .map((p) => {
        const matched = allPlans.find(
          (plan) => plan._id.toString() === p.planId
        );
        return matched ? { ...p, level: matched.level } : null;
      })
      .filter(Boolean)
      .sort((a, b) => a.level - b.level);

    // 5️⃣ Combine already owned + being bought
    const plansBeingBoughtIds = plansWithLevel.map((p) => p.planId);
    const allOwnedPlans = [...new Set([...purchasedPlanIds, ...plansBeingBoughtIds])];

    // 6️⃣ Validate all plans (sequence + existence)
    const errors = [];

    for (const planItem of plansWithLevel) {
      const selectedPlan = allPlans.find(
        (p) => p._id.toString() === planItem.planId
      );
      if (!selectedPlan) {
        errors.push(`Plan not found for ID ${planItem.planId}`);
        continue;
      }

      if (purchasedPlanIds.includes(selectedPlan._id.toString())) {
        errors.push(`You already purchased Level ${selectedPlan.level}.`);
        continue;
      }

      if (selectedPlan.level > 1) {
        const requiredLevel = selectedPlan.level - 1;
        const requiredPlan = allPlans.find((p) => p.level === requiredLevel);

        if (!requiredPlan) continue;

        if (!allOwnedPlans.includes(requiredPlan._id.toString())) {
          errors.push(`You must buy Level ${requiredLevel} first.`);
        }
      }
    }

    // ❌ Stop if validation fails
    if (errors.length > 0) {
      const uniqueErrors = [...new Set(errors)];
      return res.status(400).json({
        success: false,
        message: uniqueErrors.join(" | "),
      });
    }

    // 7️⃣ Process valid plans in correct sequence
    const successfulPlans = [];
    for (const planItem of plansWithLevel) {
      const { planId, clientAmount, paymentId } = planItem;
      const selectedPlan = allPlans.find(
        (p) => p._id.toString() === planId
      );

      const result = await handleBuyPlan({
        userId,
        planId,
        clientAmount,
        paymentId: paymentId || null,
      });

      successfulPlans.push({
        level: selectedPlan.level,
        planId,
        result,
      });

      // Update user binary info
      currentLevel = selectedPlan.level;
      userBinary.level = currentLevel;
      userBinary.hasPaid = true;
      userBinary.packageAmount = selectedPlan.upgrade;
      await userBinary.save();
    }

    console.log("✅ Plans purchased successfully:", successfulPlans);

    return res.json({
      success: true,
      message: "Plans purchased successfully",
      data: successfulPlans,
    });
  } catch (err) {
    console.error("❌ buyPlan error:", err);
    return res.status(400).json({
      success: false,
      message: err.message || "Failed to buy plan",
    });
  }
};




// ======================================================
// ⚙️ handleBuyPlan: Full Plan Purchase Workflow
// ======================================================
export async function handleBuyPlan({
  userId,
  planId,
  clientAmount,
  paymentId = null,
}) {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const user = await UserModel.findById(userId).session(session);
    if (!user) throw new Error("User not found");

    const plan = await Plan.findById(planId).session(session);
    if (!plan) throw new Error("Plan not found");

    let userBinary = await BinaryUser.findOne({ userId }).session(session);
    if (userBinary) {
      const currentLevel = userBinary.level || 0;
      const nextAllowed = currentLevel + 1;
      if (plan.level > nextAllowed)
        throw new Error(`Buy Level ${nextAllowed} first`);
      if (plan.level <= currentLevel)
        throw new Error(`You already own Level ${plan.level} or lower`);
    }

    if (paymentId) {
      const already = await UserPlan.findOne({
        "meta.paymentId": paymentId,
      }).session(session);
      if (already) {
        await session.commitTransaction();
        session.endSession();
        return { alreadyProcessed: true, userPlanId: already._id };
      }
    }

    const existing = await UserPlan.findOne({ userId, planId }).session(
      session
    );
    if (existing) throw new Error("Already purchased this plan");

    user.currentBinaryPlan = plan._id;
    await user.save({ session });

    if (user.referredBy) {
      await UserModel.findByIdAndUpdate(
        user.referredBy,
        { $addToSet: { binaryDirectTeam: user._id } },
        { session }
      );
    }

    const position = await getNextPosition(session);
    const binaryEntry = await BinaryUser.create(
      [
        {
          userId,
          level: plan.level,
          packageAmount: plan.upgrade,
          hasPaid: true,
          position,
        },
      ],
      { session }
    );

    const userPlan = await UserPlan.create(
      [
        {
          userId,
          planId: plan._id,
          isActive: true,
          purchasedAt: new Date(),
          meta: { paymentId },
        },
      ],
      { session }
    );

    const totalUsers = await BinaryUser.countDocuments({
      level: plan.level,
      hasPaid: true,
    }).session(session);

    let sponsorResponse = null;
    if (totalUsers >= plan.teamMembers) {
      sponsorResponse = await distributeIncome(position, plan.upgrade, session);
    }

    await session.commitTransaction();
    session.endSession();

    return {
      userPlan: userPlan[0],
      binaryUser: binaryEntry[0],
      sponsorResponse,
      levelCompleted: totalUsers === plan.teamMembers,
    };
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    console.error("❌ handleBuyPlan Error:", err.message);
    throw err;
  }
}

// ======================================================
// 🪙 distributeIncome: Recursive Income Distribution
// ======================================================
async function distributeIncome(position, amount, session) {
  const results = [];
  const parentPos = Math.floor(position / 2);
  if (parentPos < 1) return results;

  const parent = await BinaryUser.findOne({
    position: parentPos,
    hasPaid: true,
  })
    .populate("userId")
    .session(session);

  if (!parent) return results;

  const plan = await Plan.findOne({ level: parent.level }).session(session);
  if (!plan) return results;

  const totalUsers = await BinaryUser.countDocuments({
    level: parent.level,
    hasPaid: true,
  }).session(session);

  if (totalUsers < plan.teamMembers) return results;

  // 🔼 Upgrade logic
  if (
    !parent.hasUpgradedForLevel ||
    parent.hasUpgradedForLevel !== parent.level
  ) {
    const nextLevel = parent.level + 1;
    const nextPlan = await Plan.findOne({ level: nextLevel }).session(session);
    if (nextPlan) {
      parent.level = nextLevel;
      parent.packageAmount = nextPlan.upgrade;
      parent.hasUpgradedForLevel = nextLevel;
      await parent.save({ session });

      const user = await UserModel.findById(parent.userId).session(session);
      if (user) {
        user.currentBinaryPlan = nextPlan._id;
        await user.save({ session });
      }

      await UserPlan.create(
        [
          {
            userId: parent.userId,
            planId: nextPlan._id,
            isActive: true,
            purchasedAt: new Date(),
            meta: { upgradeFrom: parent.level - 1 },
          },
        ],
        { session }
      );
    }
  }

  // 💰 Profit Distribution
  const maxProfit = plan.netProfit;
  const alreadyReceived = parent.binaryIncome || 0;

  if (alreadyReceived < maxProfit) {
    const allowed = Math.min(amount, maxProfit - alreadyReceived);
    let wallet = await Wallet.findOne({ user: parent.userId }).session(session);
    if (!wallet) {
      wallet = await Wallet.create(
        [
          {
            user: parent.userId,
            balance: 0,
            binaryIncome: 0,
            transactions: [],
          },
        ],
        { session }
      );
      wallet = wallet[0];
    }

    wallet.binaryIncome += allowed;
    parent.binaryIncome += allowed;
    wallet.transactions.push({
      type: "binary_profit",
      amount: allowed,
      fromPosition: position,
      date: new Date(),
      meta: { level: parent.level, totalReceived: parent.binaryIncome },
    });

    await Promise.all([wallet.save({ session }), parent.save({ session })]);
  }

  // 🔁 Recursively go up
  const parentResults = await distributeIncome(parentPos, amount, session);
  results.push(...parentResults);
  return results;
}
