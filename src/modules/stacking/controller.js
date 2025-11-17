import { io } from "../../server.js";
import User from "../auth/users/model.js";
import Transaction from "../transaction/model.js";
import StackingPlan from "./stackingPlansModel.js";
import UserStackingPlan from "./userStackingPlan.js";
import miningCommissionQueue from "../../queues/miningCommissionQueue.js";
import { formatTime } from "../../utils/formateTime.js";
import moment from "moment-timezone";
import Messages from "../../config/messages.js";
import { verifyPayment } from "../../utils/verifyPayment.js";
import Wallet from "../wallet/model.js";
import Counter from "../model/counter.js";
import BinaryUser from "../binary/model.js";
import mongoose from "mongoose";
import binaryQueue from "../../queues/binaryQueue.js";
import stakingQueue from "../../queues/stakingQueue.js"; 
import BinaryMeta from "../model/binaryMeta.js";


const MINING_COOLDOWN_MINUTES = 1;
export const miningTimerController = async (req, res) => {
  try {
    console.log('start_mining_timing_api')
     // 🕒 current time (timezone optional — e.g. Asia/Karachi)
    const now = moment().tz("Asia/Karachi");

    // 🕛 next midnight (12 AM)
    const nextCycle = moment(now).endOf("day").add(1, "second");

    return res.status(200).json({
      serverTime: now.toISOString(),
      nextCycle: nextCycle.toISOString(),
      formatted: {
        server: now.format("YYYY-MM-DD HH:mm:ss"),
        nextCycle: nextCycle.format("YYYY-MM-DD HH:mm:ss"),
      },
    });
  } catch (err) {
    console.error("Mining error:", err);
    return res
      .status(500)
      .json({ error: "internal_server_error", detail: err.message });
  }
};
export const miningController = async (req, res) => {     
  try {
    console.log(req.body, "req.bodyreq.body");
    const { userId, amount, miningTime, feeTxHash, walletAddress } = req.body;
    const miner = await User.findById(userId).populate("wallet");
    console.log(miner, "minerminerminer");
    if (!miner){
      return res.status(400).json({
        success: false,
        message: `miner not found.`
      });
    } 
    // Cooldown check
   const now = miningTime ? new Date(miningTime) : new Date();
    const lastMining = miner.miningTime ? new Date(miner.miningTime) : null;
    const diffMinutes = lastMining
      ? (now - lastMining) / (1000 * 60)
      : Infinity;

    if (diffMinutes < MINING_COOLDOWN_MINUTES) {
      const remaining =Math.ceil( MINING_COOLDOWN_MINUTES - diffMinutes);
      const time = formatTime(remaining);
      return res.status(400).json({
        success: false,
        message: `Mining not allowed. Try again in  ${time}  minutes.`
      });
    }

   // ✅ Step 1: Verify blockchain fee transaction
    const verifyResult = await verifyPayment(feeTxHash, walletAddress);

    if (!verifyResult.success) {
      return res.status(400).json({
        success: false,
        message: verifyResult.message,
      });
    }
    // ✅ Reset todayIncome if date changed
    const today = new Date().toDateString();
    const lastDate = miner.wallet.todayIncomeDate
      ? new Date(miner.wallet.todayIncomeDate).toDateString()
      : null;
    console.log(miner.wallet, "miner_wallet_1");
    if (lastDate !== today) {
      miner.wallet.todayMiningCommissionEarning = 0;
      miner.wallet.todayIncomeDate = new Date();
    }
    console.log(miner.wallet, "miner_wallet_2");
    miner.wallet.balance += amount;
    miner.miningTime = now;
    miner.status = "active";
    await Promise.all([miner.save(), miner.wallet.save()]);
    console.log(miner.wallet, "miner_wallet_3");
    // Emit wallet update once
    io.to(miner._id.toString()).emit("walletUpdated", {
      wallet: miner.wallet,
      status: miner.status,
      miningTime: miner.miningTime,
      userId: miner._id.toString(),
      referredBy: miner.referredBy,
      walletAddress: miner.walletAddress,
    });

    await Transaction.create({
      userId: miner._id,
      fromUserId: miner._id,
      type: "mining_fee",
      amount,
      txHash: feeTxHash,
      createdAt: new Date(),
    });
    try {
      console.log("Scheduling deactivateUser job in miningQueue");
      await miningCommissionQueue.add("mining-commission-queue", { userId , amount }, { removeOnComplete: true });
    } catch (err) {
      console.error("Failed to schedule referralBonus job in Agenda:", err);
    }
    return res.status(200).json({
      success: true,
      message:
        "🎉 Mining successful! Referral bonuses will be processed in background.",
      wallet: miner.wallet,
      status: miner.status,
      miningTime: miner.miningTime,
      userId: miner._id.toString(),
      referredBy: miner.referredBy,
      walletAddress: miner.walletAddress,
    });
  } catch (err) {
    console.error("Mining error:", err);
    return res
      .status(500)
      .json({  success: false,  error: "internal_server_error", detail: err.message });
  }
};
////////////////////////////////////////////////////////////////////////////////////////////
export const getTeamStats = async (req, res) => {
  try {
    const { walletAddress } = req.body;
    const rootUser = await User.findOne({ walletAddress });
    if (!rootUser) {
      return res.status(404).json({
        success: false,
        message: Messages?.USER_NOT_EXIST_MESSAGE,
      });
    }

    let currentLevelUsers = [rootUser._id];
    let communityCount = 0;
    let directTeamCount = 0;

    for (let i = 1; i <= 15; i++) {
      const users = await User.find({ referredBy: { $in: currentLevelUsers } });

      if (i === 1) {
        directTeamCount = users.length;
      }

      communityCount += users.length;

      currentLevelUsers = users.map((u) => u._id);
      if (currentLevelUsers.length === 0) break;
    }

    return res.status(200).json({
      success: true,
      message: "Fetch data successfully",
      data: {
        directTeam: directTeamCount,
        communitySize: communityCount,
      },
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({
      success: false,
      message: Messages?.SERVER_ERROR_MESSAGE,
    });
  }
};
////////////////////////////////////////////////////////////////////////////////////////////
export const getAllStackingPlansWithTeamData = async (req, res) => {
  try {
    console.log(req.body, "getAllStackingPlansWithTeamData req.body");
    const { userId, walletAddress } = req.body;

    // 1️⃣ Get plans with user purchase info
    const plans = await StackingPlan.find().sort({ level: 1 }).lean();
    console.log(plans, "plansplansplans");
    let userPurchases = {};
    if (userId) {
      const purchases = await UserStackingPlan.find({ userId }).lean();
      console.log(purchases, "user_purchases_purchasesssss");
      userPurchases = purchases.reduce((acc, p) => {
        acc[p.level] = p;
        return acc;
      }, {});
    }

    // 2️⃣ Get team sizes
    const rootUser = await User.findOne({ walletAddress }).select("_id");
    const MAX_LEVEL = 10;
    const teamCounts = {};
    let currentIds = [rootUser?._id];
    for (let level = 1; level <= MAX_LEVEL; level++) {
      const result = await User.aggregate([
        { $match: { referredBy: { $in: currentIds } } },
        { $group: { _id: null, count: { $sum: 1 }, users: { $push: "$_id" } } },
      ]);
      const count = result[0]?.count || 0;
      const nextIds = result[0]?.users || [];
      teamCounts[`level${level}`] = count;
      currentIds = nextIds;
    }
    console.log(userPurchases, "userPurchasesuserPurchases");
    // 3️⃣ Merge both data sets
    const merged = plans.map((plan) => {
      const up = userPurchases[plan.level];
      return {
        ...plan,
        isPurchased: !!up?.isPurchased,
        status: up?.isPurchased ? "active" : "inActive",
        earned: up?.earned ?? 0,
        lossAmount: up?.lossAmount ?? 0,
        purchasedAt: up?.purchasedAt ?? null,
        teamSize: teamCounts[`level${plan.level}`] ?? 0,
      };
    });

    return res.json({ success: true, data: merged });
  } catch (error) {
    console.error("getPlansWithTeamData error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
};
////////////////////////////////////////////////////////////////////////////////////////////
// ⬇️ Utility function for global incremental positions
async function getNextPositionAtomic() {
  const doc = await Counter.findOneAndUpdate(
    { name: "binaryPosition" },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return doc.seq;
}
/** LEVEL_AMOUNT mapping (binary unit values by level) */
const LEVEL_AMOUNT = {
  1: 5,
  2: 10,
  3: 20,
  4: 40,
  5: 80,
  6: 160,
  7: 320,
  8: 640,
  9: 1280,
  10: 2560
};

/**
 * BUY STACKING PLAN
 * - Creates UserStackingPlan
 * - Splits 50% staking / 50% binary
 * - Creates binary nodes (1 node per $5)
 * - Enqueues binary job for each node (job triggers auto-upgrade/income chain)
 *
 * Payload: { userId, planId }
 */
export const buyStackingPlan = async (req, res) => {
  try {
    const { userId, planId } = req.body;
    if (!userId || !planId) return res.status(400).json({ success: false, message: "userId and planId required" });

    const user = await User.findById(userId);
    const plan = await StackingPlan.findById(planId);
    if (!user || !plan) return res.status(404).json({ success: false, message: "User or Plan not found" });

    // Create stacking plan record
    const userPlan = await UserStackingPlan.create({
      userId: user._id,
      level: plan.level,
      investment: plan.investment,
      totalEarning: plan.totalEarning,
      earned: 0,
      lossAmount: plan.lossAmount || 0,
      isPurchased: true,
      completed: false,
      purchasedAt: new Date(),
      status: "active"
    });

    // Transaction record
    await Transaction.create({
      userId: user._id,
      fromUserId: user._id,
      type: "plan_buy",
      amount: plan.investment,
      level: plan.level,
      txHash: null,
      createdAt: new Date()
    });

    // Split 50/50
    const stakingPart = plan.investment * 0.5;
    const binaryPart = plan.investment * 0.5;

    let wallet = await Wallet.findOne({ user: user._id });
    if (!wallet) wallet = await Wallet.create({ user: user._id });
    wallet.stakingAmount = (wallet.stakingAmount || 0) + stakingPart;
    await wallet.save();

    // Binary node creation: each $5 => 1 node
    const unit = 5;
    const nodeCount = Math.floor(binaryPart / unit);
    const createdNodes = [];

    for (let i = 0; i < nodeCount; i++) {
      const pos = await getNextPositionAtomic();
      const parentPos = pos > 1 ? Math.floor(pos / 2) : null;
      console.log(plan,'palnanananan')
      const node = await BinaryUser.create({
        userId: user._id,
        planId: userPlan._id,
        planLevel: plan.level,
        packageAmount: unit,
        position: pos,
        parentPosition: parentPos,
        hasPaid: true,
        currentLevel: 1,   // new node starts at level 1
        levelCounts: {}, // init map
      });
        // create meta entry to avoid BinaryMeta validation problems (also for audit)
      await BinaryMeta.create({
        nodeId: node._id,
        userId: user._id,
        event: "node_created",
        detail: { position: pos, planLevel: plan.level }
      });

      createdNodes.push(node);

      // enqueue job: node reached level 1 (so ancestors can recalc subtree)
      await binaryQueue.add("binary-join", {
        nodeId: node._id.toString(),
        position: pos,
        userId: user._id.toString(),
        // reachedLevel: 1
      }, { removeOnComplete: true });
    }

    return res.status(200).json({
      success: true,
      message: "Plan purchased and binary nodes created",
      userPlan,
      totalNodes: nodeCount,
      createdNodesCount: createdNodes.length
    });
  } catch (err) {
    console.error("buyStackingPlan error:", err);
    return res.status(500).json({ success: false, message: err.message });
  }
};




















// export const buyMiningPlan = async (req, res) => {
//   try {
//     console.log(req.body, "buyMiningPlan_req_body");

//     const { userId, planId, feeTxHash, walletAddress } = req.body;

//     // ✅ Required fields check
//     if (!userId || !planId) {
//       return res.status(400).json({ success: false, message: "userId and planId required" });
//     }

//     // ✅ verify blockchain transaction
//     // const verifyResult = await verifyPayment(feeTxHash, walletAddress);
//     // if (!verifyResult.success) {
//     //   return res.status(400).json({
//     //     success: false,
//     //     message: verifyResult.message,
//     //   });
//     // }

//     // ✅ Check user
//     const user = await User.findById(userId);
//     if (!user) return res.status(404).json({ success: false, message: "User not found" });

//     // ✅ Fetch plan by ID
//     const plan = await StackingPlan.findById(planId);
//     if (!plan) return res.status(400).json({ success: false, message: "Invalid planId" });

//     // ✅ Check if already purchased
//     const existing = await UserStackingPlan.findOne({
//       userId: user._id,
//       planId: plan._id,
//       isPurchased: true,
//     });

//     if (existing) {
//       return res.status(400).json({ success: false, message: "Plan already purchased" });
//     }

//     // ✅ Create purchase record
//     const purchaseObj = {
//       userId: user._id,
//       planId: plan._id,
//       level: plan.level,
//       investment: plan.investment,
//       totalEarning: plan.totalEarning,
//       earned: 0,
//       lossAmount: plan.lossAmount,
//       isPurchased: true,
//       purchasedAt: new Date(),
//     };

//     const userPlan = await UserStackingPlan.create(purchaseObj);

//     // ✅ Create transaction record
//     const tx = await Transaction.create({
//       userId: user._id,
//       fromUserId: user._id,
//       type: "plan_buy",
//       planId: plan._id,
//       level: plan.level,
//       amount: plan.investment,
//       txHash: feeTxHash || null,
//       createdAt: new Date(),
//     });

//     return res.json({
//       success: true,
//       message: "Plan purchased successfully",
//       purchase: userPlan,
//       transaction: tx,
//     });

//   } catch (err) {
//     console.error("buyMiningPlan error:", err);
//     return res.status(500).json({
//       success: false,
//       message: err.message || "Internal server error",
//     });
//   }
// };

