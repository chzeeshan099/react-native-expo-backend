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
    console.log(user, 'useruseruseruser')

    const plan = await Plan.findById(planId).session(session);
    console.log(plan, 'planplanplanplan')
    if (!plan) throw new Error('Plan not found');

    // Validate clientAmount matches DB price (prevent spoofing)
    // if (Math.abs(Number(clientAmount) - Number(plan.amount)) > 0.0001) {
    //   throw new Error('Plan amount mismatch');
    // }


    // Idempotency: prevent double processing for same paymentId (if provided)
    if (paymentId) {
      const already = await UserPlan.findOne({ 'meta.paymentId': paymentId }).session(session);
      console.log(already, 'alreadyalreadyalreadyalready')
      if (already) {
        await session.commitTransaction();
        session.endSession();
        return { alreadyProcessed: true, userPlanId: already._id };
      }
    }

    // Check user hasn't already purchased same plan (business rule)
    const existing = await UserPlan.findOne({ userId, planId }).session(session);
    if (existing) throw new Error('User already purchased this plan');
    console.log(existing, 'existingexistingexistingexisting')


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
// Step 3, 4, 5 Fix Version
async function distributeIncome(position, amount, session) {
  console.log(position,'positionposition')
  console.log(amount,'amountamount')
  console.log(session,'sessionsession')
  const results = [];
  const parentPos = Math.floor(position / 2);
  if (parentPos < 1) return results;

  console.log(`🔍 Distributing income from position ${position} to parent ${parentPos}`);
  console.log('ppppppppppppppp')

  const parent = await BinaryUser.findOne({
    position: parentPos,
    hasPaid: true,
  }).populate('userId').session(session);
  console.log(parent,'parentparentparent')

  if (!parent) {
    console.log(`❌ Parent not found or not activated`);
    return results;
  }

  const leftPos = parentPos * 2;
  const rightPos = parentPos * 2 + 1;

  const allChildren = await BinaryUser.find({
    position: { $in: [leftPos, rightPos] }
  }).session(session);

  const activeChildren = await BinaryUser.find({
    position: { $in: [leftPos, rightPos] },
    hasPaid: true
  }).session(session);

  const activeChildCount = activeChildren.length;
  
  // Detailed debug information
  console.log(`
    DEBUG INFO for Parent ${parentPos}:
    Left Position: ${leftPos}
    Right Position: ${rightPos}
    Total Children: ${allChildren.length}
    Active Children: ${activeChildCount}
    Active Children Details: ${JSON.stringify(activeChildren.map(c => ({
      position: c.position,
      level: c.level,
      hasPaid: c.hasPaid
    })))}
  `);
  
  // Initialize upgradeContributors if undefined
  if (typeof parent.upgradeContributors === 'undefined') {
    parent.upgradeContributors = 0;
  }

  console.log(`🔄 Parent ${parentPos} status: activeChildren=${activeChildCount}, upgradeContributors=${parent.upgradeContributors}`);

  // Step 4: Upgrade Logic - First handle upgrades for first 2 children
  if (parent.upgradeContributors < 2) {
    console.log(`Processing upgrade for parent ${parentPos}`);
    parent.upgradeContributors += 1;

    if (parent.upgradeContributors === 2) {
      const nextLevel = parent.level + 1;

      if (nextLevel <= 15) {
        const newPlan = await Plan.findOne({ level: nextLevel }).session(session);

        if (newPlan) {
          console.log(`🌟 Upgrading parent ${parentPos} to level ${nextLevel}`);

          parent.level = nextLevel;
          parent.packageAmount = newPlan.upgrade;

          // Update UserPlan
          await UserPlan.findOneAndUpdate(
            { userId: parent.userId, isActive: true },
            {
              planId: newPlan._id,
              upgradedAt: new Date()
            },
            { session }
          );

          // Update User
          const parentUser = await UserModel.findById(parent.userId).session(session);
          if (parentUser) {
            parentUser.currentBinaryPlan = newPlan._id;
            await parentUser.save({ session });
          }
        }
      }
    }

    await parent.save({ session });
  }

  // Step 5: Profit Logic
  // if (activeChildren.length >= 2) {  // Changed condition to check active children
    const maxAllowedIncome = parent.packageAmount * 3;
    const alreadyReceived = parent.binaryIncome || 0;

    if (alreadyReceived < maxAllowedIncome) {
      // Ensure all values are valid numbers
      const safeAmount = Number(amount || 0);
      const safeMaxAllowed = Number(maxAllowedIncome || 0);
      const safeAlreadyReceived = Number(alreadyReceived || 0);
      
      const allowedAmount = Math.min(safeAmount, safeMaxAllowed - safeAlreadyReceived);
      console.log(`Processing binary income: Amount=${allowedAmount}, MaxAllowed=${safeMaxAllowed}, AlreadyReceived=${safeAlreadyReceived}`);

      let wallet = await Wallet.findOne({ user: parent.userId }).session(session);  // Fixed: changed userId to user to match schema
     console.log(wallet,'walletwalletwalletwallet')
      if (!wallet) {
        wallet = await Wallet.create([{
          user: parent.userId,  // Fixed: changed userId to user to match schema
          balance: 0,
          binaryIncome: 0,
          transactions: []
        }], { session });
        wallet = wallet[0];
      }

      console.log(`Before update - Wallet: binaryIncome=${wallet.binaryIncome || 0}, balance=${wallet.balance || 0}, allowedAmount=${allowedAmount}`);
      
      // Convert all values to numbers and use 0 if undefined
      const currentBinaryIncome = Number(wallet.binaryIncome || 0);
      const currentBalance = Number(wallet.balance || 0);
      const amountToAdd = Number(allowedAmount || 0);
console.log(currentBinaryIncome,'currentBinaryIncomecurrentBinaryIncome')
console.log(currentBalance,'currentBalancecurrentBalance')
console.log(amountToAdd,'amountToAddamountToAdd')
      wallet.binaryIncome = currentBinaryIncome + amountToAdd;
      wallet.balance = currentBalance + amountToAdd;
      parent.binaryIncome = Number(parent.binaryIncome || 0) + amountToAdd;

      console.log(`After update - Wallet: binaryIncome=${wallet.binaryIncome}, balance=${wallet.balance}`);

      wallet.transactions.push({
        type: 'binary_match',  // Changed to match the enum in wallet schema
        amount: allowedAmount,
        fromPosition: position,
        date: new Date(),
        meta: {
          level: parent.level,
          totalReceived: parent.binaryIncome || 0,
          maxAllowed: maxAllowedIncome
        }
      });

      await Promise.all([
        wallet.save({ session }),
        parent.save({ session })
      ]);

      console.log(`💰 Credited $${allowedAmount} to parent at position ${parentPos}`);
    } else {
      console.log(`🛑 Parent ${parentPos} has reached max income`);
    }
  // }

  // Step 5: Always move up to grandparent
  const parentResults = await distributeIncome(parentPos, amount, session);
  results.push(...parentResults);

  return results;
}

// Helper to compute plan amount for a level (same formula as in seed)
// function getPlanAmountForLevel(level, base = 5) {
//   return base * Math.pow(2, level - 1);
// }
