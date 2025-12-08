import mongoose from "mongoose";
import UserPlan from "./plans/UserPlan_model.js";
import Wallet from "../wallet/model.js";
import BinaryUser from "./model.js";

export const distributeBinaryIncome = async (
  userId,
  planLevel,
  amount,
  session
) => {
  try {
    // Get all upline users up to 15 levels
    const uplines = await getUplineUsers(userId, 15);

    for (const upline of uplines) {
      // Check if upline has the required plan level
      const uplinePlan = await UserPlan.findOne({
        userId: upline.userId,
        currentLevel: planLevel,
        isActive: true,
      }).session(session);

      if (!uplinePlan) continue;

      // Check if upline hasn't reached max income for this level
      if (uplinePlan.totalIncome >= uplinePlan.maxIncome) {
        continue; // Skip this upline as they've reached max income
      }

      // Calculate remaining income capacity
      const remainingCapacity = uplinePlan.maxIncome - uplinePlan.totalIncome;
      const distributionAmount = Math.min(amount, remainingCapacity);

      // Update upline's total income and remaining income
      uplinePlan.totalIncome += distributionAmount;
      uplinePlan.remainingIncome += distributionAmount;
      await uplinePlan.save({ session });

      // Add to upline's binary wallet
      const uplineWallet = await Wallet.findOne({
        user: upline.userId,
      }).session(session);
      if (!uplineWallet) {
        throw new Error(`Wallet not found for upline user ${upline.userId}`);
      }

      // Update binary income in wallet
      uplineWallet.binaryIncome =
        (uplineWallet.binaryIncome || 0) + distributionAmount;
      await uplineWallet.save({ session });

      // Add to earnings record
      uplinePlan.uplineEarnings.push({
        uplineId: upline.userId,
        amount: distributionAmount,
        level: upline.level,
        date: new Date(),
      });
      await uplinePlan.save({ session });

      // Break if we've distributed all the income
      amount -= distributionAmount;
      if (amount <= 0) break;
    }

    // If there's remaining income, it goes to company wallet
    if (amount > 0) {
      // Here you would implement the logic to send remaining to company wallet
      console.log(`Remaining ${amount} sent to company wallet`);
    }
  } catch (error) {
    console.error("Error in distributeBinaryIncome:", error);
    throw error;
  }
};

export const releaseDaily = async (userId, planLevel) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const userPlan = await UserPlan.findOne({
      userId,
      currentLevel: planLevel,
      isActive: true,
    }).session(session);

    if (!userPlan || !userPlan.remainingIncome) {
      return;
    }

    // Release daily amount (default $2)
    const releaseAmount = Math.min(
      userPlan.remainingIncome,
      userPlan.dailyReleaseAmount
    );

    if (releaseAmount > 0) {
      // Update remaining income
      userPlan.remainingIncome -= releaseAmount;
      await userPlan.save({ session });

      // Add to user's available balance
      const wallet = await Wallet.findOne({ user: userId }).session(session);
      wallet.balance += releaseAmount;
      await wallet.save({ session });
    }

    await session.commitTransaction();
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

export const checkAndAutoUpgrade = async (userId, currentLevel) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const userPlan = await UserPlan.findOne({
      userId,
      currentLevel,
      isActive: true,
    }).session(session);

    if (!userPlan) return;

    const nextLevel = currentLevel + 1;
    if (nextLevel > 15) return; // Max level check

    const plan = await Plan.findOne({ level: nextLevel }).session(session);
    if (!plan) return;

    // Check if team count meets upgrade threshold
    if (userPlan.teamCount >= userPlan.nextUpgradeAt) {
      // Auto upgrade to next level
      // await handleBuyPlan({
      //   userId,
      //   planId: plan._id,
      //   clientAmount: plan.nextPlanPrice,
      //   session,
      // });
    }

    await session.commitTransaction();
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

async function getUplineUsers(userId, maxLevels = 15) {
  const uplines = [];
  let currentUser = await BinaryUser.findOne({ userId });
  let level = 1;

  while (currentUser?.parentId && level <= maxLevels) {
    currentUser = await BinaryUser.findOne({ userId: currentUser.parentId });
    if (currentUser) {
      uplines.push({
        userId: currentUser.userId,
        level: level++,
      });
    }
  }

  return uplines;
}
