// import agenda from "../../queues/MiningReferralQueue.js";
import { io } from "../../server.js";
import User from "../auth/users/model.js";
import Transaction from "../transaction/model.js";
import { ethers } from "ethers";
import StackingPlan from "./stackingPlansModel.js";
import UserStackingPlan from "./userStackingPlan.js";
import miningCommissionQueue from "../../queues/miningCommissionQueue.js";
import statusQueue from "../../queues/statusQueue.js";
import { formatTime } from "../../utils/formateTime.js";
import moment from "moment-timezone";
// import { miningQueue } from "../../queues/miningQueue.js";

const MINING_COOLDOWN_MINUTES = 1;
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
const PLATFORM_FEE_ADDRESS = (
  process.env.PLATFORM_FEE_ADDRESS || ""
).toLowerCase();
const FEE_AMOUNT_BNB = ethers.parseUnits("0.00001", "ether");
const MIN_CONFIRMATIONS = parseInt(process.env.MIN_FEE_CONFIRMATIONS, 10);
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
    // Prevent replay: check if feeTxHash is already used
    // const existingFee = await Transaction.findOne({
    //   txHash: feeTxHash,
    //   type: "fee",
    // });
    // if (existingFee) {
    //   return res.status(400).json({
    // success:false ,
    //   message: "Fee transaction already used"
    //  });
    // }

    // ------------- VERIFY ON-CHAIN -------------
    // const tx = await provider.getTransaction(feeTxHash);
    // if (!tx) {
    //   return res.status(400).json({
    // success:false ,
    //  message: "Fee transaction not found on chain" 
    // });
    // }

    // // Ensure tx.from belongs to miner (either passed walletAddress or miner.walletAddress)
    // const fromAddress = (tx.from || "").toLowerCase();
    // const expectedFrom = (
    //   walletAddress ||
    //   miner.walletAddress ||
    //   ""
    // ).toLowerCase();
    // if (!fromAddress || expectedFrom !== fromAddress) {
    //   return res.status(400).json({success:false , message: "Fee tx sender mismatch" });
    // }

    // const toAddress = (tx.to || "").toLowerCase();
    // if (toAddress !== PLATFORM_FEE_ADDRESS) {
    //   return res.status(400).json({success:false , message: "Fee tx receiver mismatch" });
    // }

    // // value check (BigInt compare in ethers v6)
    // if (!tx.value || tx.value !== FEE_AMOUNT_BNB) {
    //   console.log(
    //     "TX VALUE:",
    //     tx.value.toString(),
    //     "EXPECTED:",
    //     FEE_AMOUNT_BNB.toString()
    //   );
    //   return res.status(400).json({success:false , message: "Fee tx amount mismatch" });
    // }

    // // Receipt & confirmations
    // const receipt = await provider.getTransactionReceipt(feeTxHash);
    // if (!receipt || receipt.status !== 1) {
    //   return res.status(400).json({success:false , message: "Fee tx not mined or reverted" });
    // }
    // if (MIN_CONFIRMATIONS > 0) {
    //   const latestBlock = await provider.getBlockNumber();
    //   const confirmations = latestBlock - receipt.blockNumber + 1;
    //   if (confirmations < MIN_CONFIRMATIONS) {
    //     return res
    //       .status(400)
    //       .json({
    // success:false ,
    //         message: `Fee tx needs ${MIN_CONFIRMATIONS} confirmations. Currently ${confirmations}`,
    //       });
    //   }
    // }
    // ------------- END VERIFY ---------------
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
    // ✅ Add mining earnings & todayIncome
    // miner.wallet.todayMiningCommissionEarning += amount;
    // miner.wallet.miningEarnings += amount;
    miner.wallet.balance += amount;
    // miner.wallet.todayIncome += amount;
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
      type: "mining",
      amount,
      txHash: null,
      createdAt: new Date(),
    });
    // ✅ Job queue wallet upliners update in background jobs
    try {
      // Schedule job for 8 hours later
      console.log("Scheduling deactivateUser job in miningQueue");
      await miningCommissionQueue.add("mining-commission-queue", { userId , amount }, { removeOnComplete: true });
      // await statusQueue.add(
      //   "status-update-queue",
      //   { userId },
      //   { delay: 1 * 60 * 1000 },
      //   { removeOnComplete: true }
      // );
    } catch (err) {
      console.error("Failed to schedule referralBonus job in Agenda:", err);
      // Don't throw error, just log it since mining was successful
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
      .json({ error: "internal_server_error", detail: err.message });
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
export const buyMiningPlan = async (req, res) => {
  try {
    console.log(req.body, "buyMiningPlan_req_body");
    const {
      userId,
      levels /* array of levels or single number */,
      paymentTxHash,
    } = req.body;
    if (!userId || !levels)
      return res.status(400).json({ error: "userId and levels required" });

    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ error: "user not found" });

    const levelArray = Array.isArray(levels) ? levels : [levels];

    const plans = await StackingPlan.find({ level: { $in: levelArray } });

    if (plans.length === 0)
      return res
        .status(400)
        .json({ error: "no plans found for provided levels" });

    const createdTransactions = [];

    for (const plan of plans) {
      // Check if already purchased
      const existing = await UserStackingPlan.findOne({
        userId: user._id,
        level: plan.level,
      });
      if (existing && existing.isPurchased) {
        // skip or optionally provide feedback
        continue;
      }

      // Create or update purchase record
      const purchaseObj = {
        userId: user._id,
        level: plan.level,
        investment: plan.investment,
        totalEarning: plan.totalEarning,
        earned: existing?.earned ?? 0,
        lossAmount: plan.lossAmount,
        isPurchased: true,
        purchasedAt: new Date(),
      };

      if (existing) {
        // update existing document
        await UserStackingPlan.findByIdAndUpdate(existing._id, purchaseObj);
      } else {
        await UserStackingPlan.create(purchaseObj);
      }

      // Create transaction record for purchase if you want
      const tx = await Transaction.create({
        userId: user._id,
        fromUserId: user._id,
        type: "plan_buy",
        level: plan.level,
        amount: plan.investment,
        txHash: paymentTxHash || null,
        createdAt: new Date(),
      });
      createdTransactions.push(tx);
    }

    const userPurchases = await UserStackingPlan.find({
      userId: user._id,
      level: { $in: levelArray },
      isPurchased: true,
    });

    return res.json({
      success: true,
      message: "Plans purchased successfully",
      purchases: userPurchases,
      transactions: createdTransactions,
    });
  } catch (err) {
    console.error("buyMiningPlan error:", err);
    return res
      .status(500)
      .json({ success: false, message: "server_error", detail: err.message });
  }
};
