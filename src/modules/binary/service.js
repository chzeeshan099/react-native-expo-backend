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

  // Find parent and ensure they have paid/activated
  const parent = await BinaryUser.findOne({ 
    position: parentPos,
    hasPaid: true  // Only distribute to activated parents
  }).session(session);
  
  if (!parent) {
    console.log(`No active parent found at position ${parentPos}`);
    return null;
  }

  // Find ACTIVE children (hasPaid = true) for parent
  const leftPos = parentPos * 2;
  const rightPos = parentPos * 2 + 1;

  const activeChildren = await BinaryUser.find({ 
    position: { $in: [leftPos, rightPos] },
    hasPaid: true  // Only count activated children
  }).session(session);

  const activeChildCount = activeChildren.length;
  console.log(`Position ${position} paying ${amount} to parent at ${parentPos}. Active children: ${activeChildCount}`);

  // For first 2 ACTIVE children, trigger upgrade
  if (activeChildCount <= 2) {
    // Verify minimum amount for upgrade
    const nextLevel = (parent.level || 1) + 1;
    const requiredAmount = getPlanAmountForLevel(nextLevel);
    
    if (amount >= requiredAmount) {
      console.log(`Upgrading parent ${parent.userId} at pos ${parentPos} to level ${nextLevel}`);
      // UPGRADE action
      parent.level = nextLevel;
      parent.packageAmount = requiredAmount;
      await parent.save({ session });

      // Log upgrade if CommissionLog exists
      if (typeof CommissionLog !== 'undefined') {
        await CommissionLog.create([{
          fromPosition: position,
          toUser: parent.userId,
          amount: amount,
          type: 'upgrade',
          meta: { parentPos, activeChildCount, newLevel: nextLevel }
        }], { session });
      }

      return {
        sponsorId: parent.userId,
        sponsorPosition: parent.position,
        action: 'upgrade',
        newLevel: nextLevel,
        newPackageAmount: requiredAmount,
        newBalance: null
      };
    } else {
      console.log(`Insufficient amount ${amount} for upgrade to level ${nextLevel} (needs ${requiredAmount})`);
    }
  } else {
    // PROFIT action for parents with more than 2 active children
    console.log(`Distributing profit to parent ${parent.userId} at pos ${parentPos}`);
    
    // Verify parent can receive this amount based on their level
    const maxAllowedIncome = parent.packageAmount * 2; // or whatever your rule is
    const alreadyReceived = (parent.binaryIncome || 0);
    
    if (alreadyReceived >= maxAllowedIncome) {
      console.log(`Parent ${parent.userId} already reached max income ${maxAllowedIncome}`);
      return null;
    }

    // Calculate allowed amount (respect daily/total limits)
    const allowedAmount = Math.min(
      amount,
      maxAllowedIncome - alreadyReceived
    );

    if (allowedAmount <= 0) {
      console.log(`No income allowed for parent ${parent.userId} (received: ${alreadyReceived}, max: ${maxAllowedIncome})`);
      return null;
    }

    // Credit parent's wallet
    let wallet = await Wallet.findOne({ userId: parent.userId }).session(session);
    if (!wallet) {
      wallet = await Wallet.create([{ 
        userId: parent.userId, 
        balance: 0,
        binaryIncome: 0,
        transactions: [] 
      }], { session });
      wallet = wallet[0];
    }

    // Update both wallet and binary income tracking
    wallet.binaryIncome = (wallet.binaryIncome || 0) + allowedAmount;
    wallet.balance = (wallet.balance || 0) + allowedAmount;
    parent.binaryIncome = (parent.binaryIncome || 0) + allowedAmount;

    // Record transaction with more details
    wallet.transactions.push({ 
      type: 'binary_profit',
      amount: allowedAmount,
      fromPosition: position,
      date: new Date(),
      meta: {
        totalReceived: parent.binaryIncome,
        maxAllowed: maxAllowedIncome
      }
    });

    await Promise.all([
      wallet.save({ session }),
      parent.save({ session })
    ]);

    // Log commission if CommissionLog exists
    if (typeof CommissionLog !== 'undefined') {
      await CommissionLog.create([{
        fromPosition: position,
        toUser: parent.userId,
        amount: allowedAmount,
        type: 'profit',
        meta: { 
          parentPos,
          totalReceived: parent.binaryIncome,
          maxAllowed: maxAllowedIncome
        }
      }], { session });
    }

    console.log(`Credited ${allowedAmount} to parent ${parent.userId} at pos ${parentPos}`);
    return {
      sponsorId: parent.userId,
      sponsorPosition: parent.position,
      action: 'profit',
      amountCredited: allowedAmount,
      newBalance: wallet.balance,
      totalBinaryIncome: parent.binaryIncome,
      maxAllowedIncome
    };
  }
}

// Helper to compute plan amount for a level (same formula as in seed)
function getPlanAmountForLevel(level, base = 5) {
  return base * Math.pow(2, level - 1);
}
