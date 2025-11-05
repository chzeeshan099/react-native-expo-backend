import { randomBytes } from "crypto";
import jwt from "jsonwebtoken";
import { ethers } from "ethers";
import User from "./model.js";
import Wallet from "../../wallet/model.js";
import UserPlan from "../../binary/plans/UserPlan_model.js";
import Plan from "../../binary/plans/Plan_model.js";

import { resetTodayIncome } from "../../../utils/resetTodayIncome.js";
import Messages from "../../../constants/messages.js";
// Recursive referral tree (15 levels max)
async function getReferralTree(userId, level = 1, maxLevel = 15) {
  if (level > maxLevel) return [];

  const referrals = await User.find({ referredBy: userId });

  const result = [];
  for (let ref of referrals) {
    const subTree = await getReferralTree(ref._id, level + 1, maxLevel);
    result.push({
      id: ref._id,
      walletAddress: ref.walletAddress,
      level,
      children: subTree,
    });
  }
  return result;
}

// ✅ Step 1: Get Nonce
export const getNonce = async (req, res) => {
  try {
    const totalUsers = await User.countDocuments();
    const isFirstUser = totalUsers === 0;
    const { walletAddress, ref } = req.body;

    // ✅ Step 1: Dynamic referral validation
    if (!isFirstUser) {
      if (!ref || ref === "") {
        return res
          .status(400)
          .json({ message: Messages?.REQUIRED_MESSAGE("referredBy") });
      }

      // ✅ Check if ref is a valid user
      const refUser = await User.findById(ref);
      if (!refUser) {
        return res
          .status(400)
          .json({ message: Messages?.INVALID_MESSAGE("referredBy") });
      }
    }

    // ✅ Step 2: Pehle check karo user exist karta hai ya nahi
    let user = await User.findOne({ walletAddress });

    if (!user) {
      user = new User({
        walletAddress,
        nonce: randomBytes(16).toString("hex"),
        ...(ref && { referredBy: ref }),
      });
      await user.save();

      // ✅ Create wallet for new user and link to user
      const wallet = new Wallet({ user: user._id });
      await wallet.save();
      user.wallet = wallet._id;
      await user.save();

      // ✅ Agar ref exist hai to referrer ke directTeam me add karo
      if (ref) {
        await User.findByIdAndUpdate(ref, {
          $addToSet: { directTeam: user._id },
        });
      }
    } else {
      // ✅ Existing user: sirf nonce refresh karo
      user.nonce = randomBytes(16).toString("hex");
      await user.save();
    }

    return res.status(200).json({ nonce: user.nonce });
  } catch (err) {
    console.error("❌ getNonce error:", err);
    return res.status(500).json({ message: Messages?.SERVER_ERROR_MESSAGE });
  }
};

// ✅ Step 2: Verify Signature
export const verifySignature = async (req, res) => {
  try {
    const { walletAddress, signature } = req.body;
    console.log(walletAddress, signature, "walletAddress, signature");
    let user = await User.findOne({ walletAddress });
    if (!user) {
      return res
        .status(404)
        .json({ message: Messages?.USER_NOT_EXIST_MESSAGE });
    }
    // ✅ Reset wallet todayIncome if needed before login response
    // Do not overwrite user, just call resetTodayIncome for wallet if needed
    await resetTodayIncome(user); // If this mutates and saves, fine. If not, adjust resetTodayIncome to do so.

    // ✅ same message as signed by frontend
    const message = `Login with wallet. Nonce: ${user.nonce}`;

    // ✅ recover address
    const recoveredAddress = ethers.verifyMessage(message, signature);
    if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
      return res
        .status(401)
        .json({ message: Messages?.INVALID_MESSAGE("signature") });
    }

    // ✅ issue JWT
    const token = jwt.sign({ walletAddress }, process.env.JWT_SECRET, {
      expiresIn: "1h",
    });

    // ✅ generate & save referral link (agar pehle na ho)
    if (!user.referralLink) {
      user.referralLink = `${process.env.FRONTEND_URL}/auth/login/?ref=${user?._id}`;
    }

    // ✅ refresh nonce
    user.nonce = randomBytes(16).toString("hex");
    user.token = token;
    await user.save();
    // ✅ get 15-level referral tree
    const referralTree = await getReferralTree(user._id);

    return res.status(200).json({
      token,
      message: "Login successful",
      status:user?.status,
      referralLink: user.referralLink,
      referralTree,
      walletAddress,
      userId: user._id,
      image_url: user.image_url || null,
      referredBy: user.referredBy || null,
    });
  } catch (err) {
    console.error("❌ verifySignature error:", err);
    return res.status(500).json({ message: Messages?.SERVER_ERROR_MESSAGE });
  }
};

// Get referrals of a specific user at a specific level
export const getReferralsAtLevel = async (req, res) => {
  try {
    const { walletAddress, level } = req.body;
    const targetLevel = parseInt(level);
    console.log(walletAddress, level, "walletAddress, level1111111");

    // Find root user by walletAddress
    const rootUser = await User.findOne({ walletAddress });
    console.log("Root User:", rootUser);
    if (!rootUser) {
      return res
        .status(404)
        .json({ message: Messages?.USER_NOT_EXIST_MESSAGE });
    }

    let currentLevelUsers = [rootUser._id];
    let result = [];

    for (let i = 1; i <= targetLevel; i++) {
      const users = await User.find({ referredBy: { $in: currentLevelUsers } });
      if (i === targetLevel) {
        result = users;
        break;
      }
      currentLevelUsers = users.map((u) => u._id);
      if (currentLevelUsers.length === 0) break;
    }

    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: Messages?.SERVER_ERROR_MESSAGE });
  }
};

// ✅ Get wallet details
export const getWallet = async (req, res) => {
  try {
    const id = req.params.id;
    if (!id) {
      return res
        .status(404)
        .json({ error: Messages?.REQUIRED_MESSAGE("userID") });
    }

    // 👉 user ke sath wallet populate karna
    let user = await User.findById(id).populate("wallet");

    if (!user) {
      return res.status(404).json({ error: Messages?.USER_NOT_EXIST_MESSAGE });
    }

    // ✅ wallet resetTodayIncome me bhejna (user nahi)
    if (user.wallet) {
      user.wallet = await resetTodayIncome(user.wallet);
    }

    return res.json({ wallet: user.wallet });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: Messages?.SERVER_ERROR_MESSAGE });
  }
};

export const updateUserImage = async (req, res) => {
  try {
    const { imageUrl, userID } = req.body;

    // ✅ Fetch User
    const user = await User.findById(userID);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: Messages?.NOT_FOUND_MESSAGE("User"),
      });
    }

    // ✅ Update Image URL
    user.image_url = imageUrl;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Profile image updated successfully",
      image_url: user.image_url,
    });
  } catch (error) {
    console.error("Error updating user image:", error);
    return res.status(500).json({
      success: false,
      message: Messages?.SERVER_ERROR_MESSAGE,
    });
  }
};

export const getUserByID = async (req, res) => {
  try {
    const id = req.params.id;
    if (!id) {
      return res
        .status(404)
        .json({ error: Messages?.REQUIRED_MESSAGE("userID") });
    }

    // ✅ populate wallet + userPlans (without lean())
    const user = await User.findById(id).populate("wallet").populate({
      path: "currentBinaryPlan",
      model: "Plan",
    });

    if (!user) {
      return res.status(404).json({ error: Messages?.USER_NOT_EXIST_MESSAGE });
    }

    // ✅ Optional: Reset today's income first
    const userWithUpdatedWallet = await resetTodayIncome(user);
    user.wallet = userWithUpdatedWallet.wallet;
    console.log(user, "useruseruseruseru");
    // Get all user plans and their corresponding plan details
    let userPlans = await UserPlan.find({
      userId: id,
      isActive: true,
    }).sort({ currentLevel: 1 });

    // Get all plans for reference
    const allPlans = await Plan.find({}).select(
      "name level price teamMembers maxIncome upgradeAmount"
    );

    // Map plan details to each user plan
    userPlans = userPlans.map((userPlan) => {
      const planDetails = allPlans.find(
        (p) => p.level === userPlan.currentLevel
      );
      return {
        ...userPlan.toObject(),
        planDetails: planDetails
          ? {
              name: planDetails.name,
              level: planDetails.level,
              price: planDetails.price,
              teamMembers: planDetails.teamMembers,
              maxIncome: planDetails.maxIncome,
              upgradeAmount: planDetails.upgradeAmount,
            }
          : null,
      };
    });
    console.log(userPlans, "userPlansuserPlansuserPlans");
    // ✅ Convert mongoose document to plain JS object
    const userData = user.toObject();

    // Add plans to user data
    userData.plans = userPlans;

    // ✅ Remove sensitive fields
    delete userData.nonce;
    delete userData.token;

    // ✅ Add helper userId
    userData.userId = user._id;

    return res.json({ user: userData });
  } catch (err) {
    console.error("❌ getUserByID error:", err);
    return res.status(500).json({ error: "server_error" });
  }
};

export const getProfile = async (req, res) => {
  try {
    return res.json({
      message: "Protected route access granted!",
      user: req.user,
    });
  } catch (err) {
    return res.status(500).json({ message: "Server error" });
  }
};