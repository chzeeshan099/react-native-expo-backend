import mongoose from 'mongoose';
import Plan from "./plans/Plan_model.js";
import UserModel from '../auth/users/model.js';
import BinaryUser from "./model.js";
import UserPlan from "./plans/UserPlan_model.js";
import Wallet from "../wallet/model.js";



// get next heap-style position
export async function getNextPosition(session = null) {
  // lock by using findOne + sort in transaction to avoid race
  const opts = session ? { session } : {};
  const last = await BinaryUser.findOne({}, null, { sort: { position: -1 }, ...opts });
  return last ? last.position + 1 : 1;
}






// main buy plan handler
export async function handleBuyPlan({ userId, planId, clientAmount, paymentId = null }) {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    // Basic checks
    console.log(userId, 'userIduserIduserIduserId')
    console.log(planId, 'planIdplanIdplanIdplanId')
    console.log(clientAmount, 'clientAmountclientAmountclientAmount')
    console.log(paymentId, 'paymentIdpaymentIdpaymentIdpaymentId')
    const user = await UserModel.findById(userId).session(session);
    if (!user) throw new Error('User not found');

    const plan = await Plan.findById(planId).session(session);
    console.log(plan, 'planplanplanplan')
    if (!plan) throw new Error('Plan not found');

    // Validate clientAmount matches DB price (prevent spoofing)
    if (Math.abs(Number(clientAmount) - Number(plan.amount)) > 0.0001) {
      throw new Error('Plan amount mismatch');
    }


    // Idempotency: prevent double processing for same paymentId (if provided)
    if (paymentId) {
      const already = await UserPlan.findOne({ 'meta.paymentId': paymentId }).session(session);
      if (already) {
        await session.commitTransaction();
        session.endSession();
        return { alreadyProcessed: true, userPlanId: already._id };
      }
    }

    // Check user hasn't already purchased same plan (business rule)
    const existing = await UserPlan.findOne({ userId, planId }).session(session);
    if (existing) throw new Error('User already purchased this plan');


    // Set user's currentBinaryPlan to this plan
    user.currentBinaryPlan = plan._id;
    await user.save({ session });

    // Add user to referrer's binaryDirectTeam if referredBy exists
    if (user.referredBy) {
      await UserModel.findByIdAndUpdate(
        user.referredBy,
        { $addToSet: { binaryDirectTeam: user._id } },
        { session }
      );
    }
    const position = await getNextPosition(session); // returns integer position
    const binaryEntry = await BinaryUser.create([{
      userId,
      level: plan.level,
      packageAmount: plan.amount,
      hasPaid: true,
      position
    }], { session });

    // record purchase in UserPlan with payment meta
    const userPlanDoc = await UserPlan.create([{
      userId,
      planId: plan._id,
      isActive: true,
      purchasedAt: new Date(),
      meta: { paymentId }
    }], { session });

    // distribute income up the tree (parent only logic per your rule)
    const sponsorResponse = await distributeIncome(position, plan.amount, session);

    await session.commitTransaction();
    session.endSession();

    return {
      userPlan: userPlanDoc[0],
      binaryUser: binaryEntry[0],
      sponsorResponse
    };
  } catch (err) {
    await session.abortTransaction();
    session.endSession();
    throw err;
  }
}










/**
 * distributeIncome
 * - position: integer (heap index)
 * - amount: package amount user paid
 *
 * Behavior (per your rule):
 * - find parent: Math.floor(position/2)
 * - check children count under parent (positions parent*2 and parent*2+1)
 * - if children count <= 2 (meaning these are first two payments), treat them as upgrade payments:
 *     -> record upgrade action on parent (we will store as CommissionLog type 'upgrade' or update parent's level)
 * - else child payments become profit: credit parent's wallet by `amount` and log commission
 *
 * Returns sponsor action and new wallet balance.
 */
async function distributeIncome(position, amount, session) {
  const parentPos = Math.floor(position / 2);
  if (parentPos < 1) return null;

  const parent = await BinaryUser.findOne({ position: parentPos }).session(session);
  if (!parent) return null;

  // find children present for parent:
  const leftPos = parentPos * 2;
  const rightPos = parentPos * 2 + 1;

  const children = await BinaryUser.find({ position: { $in: [leftPos, rightPos] } }).session(session);
  const childCount = children.length;

  if (childCount <= 2) {
    // UPGRADE action
    // Update parent's level and packageAmount
    parent.level = (parent.level || 1) + 1;
    parent.packageAmount = getPlanAmountForLevel(parent.level); // helper below
    await parent.save({ session });

    // log upgrade (optional CommissionLog model)
    if (typeof CommissionLog !== 'undefined') {
      await CommissionLog.create([{
        fromPosition: position,
        toUser: parent.userId,
        amount: amount,
        type: 'upgrade',
        meta: { parentPos, childCount }
      }], { session });
    }

    return {
      sponsorId: parent.userId,
      sponsorPosition: parent.position,
      action: 'upgrade',
      newLevel: parent.level,
      newPackageAmount: parent.packageAmount,
      newBalance: null
    };
  } else {
    // PROFIT action: credit parent wallet by `amount`
    let wallet = await Wallet.findOne({ userId: parent.userId }).session(session);
    if (!wallet) {
      wallet = await Wallet.create([{ userId: parent.userId, balance: 0, transactions: [] }], { session });
      wallet = wallet[0];
    }
    wallet.binaryIncome = (wallet.binaryIncome || 0) + amount;
    wallet.transactions.push({ type: 'profit', amount, date: new Date() });
    await wallet.save({ session });

    // log commission if CommissionLog exists
    if (typeof CommissionLog !== 'undefined') {
      await CommissionLog.create([{
        fromPosition: position,
        toUser: parent.userId,
        amount,
        type: 'profit',
        meta: { parentPos }
      }], { session });
    }

    return {
      sponsorId: parent.userId,
      sponsorPosition: parent.position,
      action: 'profit',
      amountCredited: amount,
      newBalance: wallet.balance
    };
  }
}

// Helper to compute plan amount for a level (same formula as in seed)
function getPlanAmountForLevel(level, base = 5) {
  return base * Math.pow(2, level - 1);
}
