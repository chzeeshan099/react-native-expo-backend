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
    const sponsorResponse = await distributeIncome(position, plan.upgrade, session);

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
  console.log("\n==============================");
  console.log("💥 DISTRIBUTE INCOME START");
  console.log("Position:", position, "Amount:", amount);
  console.log("==============================\n");

  const results = [];
  const parentPos = Math.floor(position / 2);
  if (parentPos < 1) {
    console.log("🧱 Reached root — no parent above.");
    return results;
  }

  console.log(`🔍 Finding parent for position ${position} → Parent Position: ${parentPos}`);

  // Step 1: Find parent binary record
  const parent = await BinaryUser.findOne({
    position: parentPos,
    hasPaid: true,
  })
    .populate("userId")
    .session(session);

  if (!parent) {
    console.log(`❌ Parent not found or not active at position ${parentPos}`);
    return results;
  }
console.log(parent, 'parentparentparentparent')
  console.log(`✅ Found Parent (${parent.userId.username || parent.userId._id}) at level ${parent.level}`);

  // Step 2: Find children (left/right positions)
  const leftPos = parentPos * 2;
  const rightPos = parentPos * 2 + 1;
  const children = await BinaryUser.find({
    position: { $in: [leftPos, rightPos] },
    hasPaid: true,
  }).session(session);

  console.log(`👶 Active Children Count: ${children.length}`);
  console.log(
    "Children positions:",
    children.map((c) => c.position)
  );

  // Initialize upgrade contributors if missing
  parent.upgradeContributors = parent.upgradeContributors || 0;
  console.log(`📊 Parent upgradeContributors before: ${parent.upgradeContributors}`);

  // Step 3: Handle upgrade logic
  if (parent.upgradeContributors < 2) {
    console.log(`⚙️ Processing upgrade contributor for parent ${parentPos}`);
    parent.upgradeContributors += 1;

    // When parent has received 2 contributors → upgrade level
    if (parent.upgradeContributors === 2) {
      const nextLevel = parent.level + 1;
      console.log(`🚀 Parent eligible for upgrade to Level ${nextLevel}`);

      const newPlan = await Plan.findOne({ level: nextLevel }).session(session);
      if (newPlan) {
        console.log(`🌟 Upgrading to new plan amount: ${newPlan.amount}`);

        parent.level = nextLevel;
        parent.packageAmount = newPlan.amount; // FIXED: use amount instead of upgrade
        parent.binaryIncome = parent.binaryIncome || 0;

        // Update UserPlan
        await UserPlan.findOneAndUpdate(
          { userId: parent.userId, isActive: true },
          { planId: newPlan._id, upgradedAt: new Date() },
          { session }
        );

        // Update user's active plan reference
        const parentUser = await UserModel.findById(parent.userId).session(session);
        if (parentUser) {
          parentUser.currentBinaryPlan = newPlan._id;
          await parentUser.save({ session });
        }

        console.log(`✅ Parent upgraded to Level ${nextLevel}`);
      } else {
        console.log(`⚠️ No next level plan found for level ${nextLevel}`);
      }
    }

    await parent.save({ session });
  }

 // 🔹 Step 4: Profit Distribution Logic
if (children.length >= 2) {
  const maxAllowedIncome = Number(parent.packageAmount) * 3;
  const alreadyReceived = Number(parent.binaryIncome || 0);
  const safeAmount = Number(amount || 0);

  console.log("====================================");
  console.log("💰 [PROFIT CALCULATION START]");
  console.log(`👤 Parent: ${parent.userId.username || parent.userId._id}`);
  console.log(`📦 Package Amount: $${parent.packageAmount}`);
  console.log(`🧮 Max Allowed Income (3x): $${maxAllowedIncome}`);
  console.log(`💵 Already Received: $${alreadyReceived}`);
  console.log(`📥 Incoming Amount (safeAmount): $${safeAmount}`);
  console.log("====================================");

  console.log(`💰 Profit Check → max=${maxAllowedIncome}, received=${alreadyReceived}`);

  if (alreadyReceived < maxAllowedIncome) {
    const allowedAmount = Math.min(safeAmount, maxAllowedIncome - alreadyReceived);
    console.log(`✅ Creditable profit amount = $${allowedAmount}`);

    // 🪙 Find or Create Wallet
    let wallet = await Wallet.findOne({ user: parent.userId }).session(session);
    if (!wallet) {
      console.log(`🪙 Wallet not found → creating new wallet for user ${parent.userId._id}`);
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
      console.log("🆕 Wallet created successfully ✅");
    }

    console.log("💼 Wallet Before Update:");
    console.log(`   • Balance: $${wallet.balance}`);
    console.log(`   • Binary Income: $${wallet.binaryIncome}`);
    // console.log(`   • Transactions: ${wallet.transactions.length}`);

    // 💾 Update wallet & parent record
    wallet.binaryIncome = Number(wallet.binaryIncome || 0) + allowedAmount;
    wallet.balance = Number(wallet.balance || 0) + allowedAmount;
    parent.binaryIncome = Number(parent.binaryIncome || 0) + allowedAmount;

    wallet.transactions.push({
      type: "binary_match",
      amount: allowedAmount,
      fromPosition: position,
      date: new Date(),
      meta: {
        level: parent.level,
        totalReceived: parent.binaryIncome,
        maxAllowed: maxAllowedIncome,
      },
    });

    await Promise.all([wallet.save({ session }), parent.save({ session })]);

    console.log("💼 Wallet After Update:");
    console.log(`   • New Balance: $${wallet.balance}`);
    console.log(`   • New Binary Income: $${wallet.binaryIncome}`);
    // console.log(`   • Total Transactions: ${wallet.transactions.length}`);
    console.log(
      `💸 Profit added: +$${allowedAmount} → Wallet=${wallet.balance}, BinaryIncome=${wallet.binaryIncome}`
    );
  } else {
    console.log(
      `🛑 Max income reached — AlreadyReceived(${alreadyReceived}) >= MaxAllowed(${maxAllowedIncome})`
    );
  }

  console.log("💰 [PROFIT CALCULATION END]");
  console.log("====================================\n");
} else {
  console.log(`⏳ Not enough children yet for profit (need >=2, got ${children.length})`);
}


  // Step 5: Recursive call for upper parent
  console.log(`🔁 Moving up to grandparent from position ${parentPos}`);
  const parentResults = await distributeIncome(parentPos, amount, session);
  results.push(...parentResults);

  console.log(`✅ DISTRIBUTE COMPLETED for position ${position}\n`);
  return results;
}


// Helper to compute plan amount for a level (same formula as in seed)
// function getPlanAmountForLevel(level, base = 5) {
//   return base * Math.pow(2, level - 1);
// }
