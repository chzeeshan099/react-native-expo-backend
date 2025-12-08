// import mongoose from "mongoose";
// import Plan from "./plans/Plan_model.js";
// import UserModel from "../auth/users/model.js";
// import BinaryUser from "./model.js";
// import UserPlan from "./plans/UserPlan_model.js";
// import Wallet from "../wallet/model.js";
// import User from "../auth/users/model.js";

// // get next heap-style position
// // modules/binary/getNextPosition.js

// export async function getNextPosition(session = null) {
//   const opts = session ? { session } : {};

//   const last = await BinaryUser.findOne({}, null, {
//     sort: { position: -1 },
//     ...opts,
//   });

//   // ✅ Always return a valid number
//   const nextPos =
//     last && typeof last.position === "number" ? last.position + 1 : 1;

//   console.log("🧮 Next Binary Position:", nextPos);

//   return nextPos;
// }

// // main buy plan handler
// export const handleBuyPlan = async ({
//   userId,
//   planId,
//   clientAmount,
//   paymentId = null,
// }) => {
//   const session = await mongoose.startSession();
//   session.startTransaction();
//   try {
//     const plan = await Plan.findById(planId).session(session);
//     if (!plan) throw new Error("Plan not found.");
//     console.log("Plan found:", plan);

//     const user = await User.findById(userId).session(session);
//     if (!user) throw new Error("User not found.");

//     // ✅ Get latest binary state and user plan
//     let userBinary = await BinaryUser.findOne({ userId })
//       .sort({ level: -1 })
//       .session(session);

//     let existingUserPlan = await UserPlan.findOne({ userId, isActive: true })
//       .sort({ currentLevel: -1 })
//       .session(session);

//     const currentLevel = existingUserPlan?.currentLevel || 0;
//     const nextAllowedLevel = currentLevel + 1;

//     // ✅ Sequential rule (unless direct higher level purchase)
//     if (plan.level > nextAllowedLevel && !clientAmount) {
//       throw new Error(
//         `You must buy plans in sequence. Please buy Level ${nextAllowedLevel} first.`
//       );
//     }

//     if (plan.level <= currentLevel) {
//       throw new Error(`You already own Level ${plan.level} or lower.`);
//     }

//     // ✅ Wallet check
//     const wallet = await Wallet.findOne({ user: userId }).session(session);
//     if (!wallet || (!clientAmount && wallet.balance < plan.nextPlanPrice)) {
//       throw new Error("Insufficient balance.");
//     }

//     // Calculate amount to deduct
//     const deductAmount = clientAmount || plan.nextPlanPrice;
//     // wallet.balance -= deductAmount;
//     await wallet.save({ session });

//     // ✅ Binary handling
//     let position;
//     if (userBinary) {
//       // Update existing
//       userBinary.level = plan.level;
//       userBinary.packageAmount = deductAmount;
//       userBinary.hasPaid = true;
//       await userBinary.save({ session });
//       position = userBinary.position;
//     } else {
//       // Create new
//       position = await getNextPosition(session);
//       if (!position || isNaN(position)) {
//         throw new Error("Invalid position calculated for binary tree");
//       }

//       userBinary = await BinaryUser.create(
//         [
//           {
//             userId,
//             parentId: null,
//             position,
//             level: plan.level,
//             packageAmount: deductAmount,
//             hasPaid: true,
//           },
//         ],
//         { session }
//       );
//     }

   
//   // ✅ Save / update plan (without marking old ones inactive)
// let userPlan = await UserPlan.findOne({ userId, planId: plan._id }).session(session);

// if (!userPlan) {
//   // Create a fresh plan record if not exists
//   userPlan = await UserPlan.create(
//     [
//       {
//         userId,
//         planId: plan._id,
//         amount: plan.nextPlanPrice,
//         paymentId,
//         isActive: true,
//         currentLevel: plan.level,
//         totalIncome: 0,
//         remainingIncome: 0,
//         teamCount: 0,
//         autoUpgraded: false,
//       },
//     ],
//     { session }
//   );
//   userPlan = userPlan[0];
// } else {
//   // Just update existing — but don’t deactivate old plans
//   userPlan.isActive = true;
//   userPlan.currentLevel = plan.level;
//   userPlan.amount = plan.nextPlanPrice;
//   await userPlan.save({ session });
// }


//     // ✅ Distribute income
//     // await distributeIncome(userId, plan.nextPlanPrice, session);
//     if (!position || isNaN(position)) {
//       throw new Error(`Invalid position: ${position}`);
//     }
//     await distributeIncome(position, plan.nextPlanPrice, session);

//     await session.commitTransaction();
//     session.endSession();

//     return {
//       success: true,
//       message: `Plan Level ${plan.level} purchased successfully.`,
//       data: { userPlan, wallet, userBinary },
//     };
//   } catch (error) {
//     await session.abortTransaction();
//     session.endSession();
//     console.error("❌ Error in handleBuyPlan:", error);
//     throw new Error(error.message || "Transaction failed");
//   }
// };

// /**
//  * distributeIncome
//  * - position: integer (heap index)
//  * - amount: package amount user paid
//  *
//  * Behavior (per your rule):
//  * - find parent: Math.floor(position/2)
//  * - check children count under parent (positions parent*2 and parent*2+1)
//  * - if children count <= 2 (meaning these are first two payments), treat them as nextPlanPrice payments:
//  *     -> record nextPlanPrice action on parent (we will store as CommissionLog type 'nextPlanPrice' or update parent's level)
//  * - else child payments become profit: credit parent's wallet by `amount` and log commission
//  *
//  * Returns sponsor action and new wallet balance.
//  */
// // Step 3, 4, 5 Fix Version
// async function distributeIncome(position, amount, session) {
//   console.log("\n==============================");
//   console.log("💥 DISTRIBUTE INCOME START");
//   console.log("Position:", position, "Amount:", amount);
//   console.log("==============================\n");

//   const results = [];
//   const parentPos = Math.floor(position / 2);
//   if (parentPos < 1) {
//     console.log("🧱 Reached root — no parent above.");
//     return results;
//   }

//   console.log(
//     `🔍 Finding parent for position ${position} → Parent Position: ${parentPos}`
//   );

//   // Step 1: Find parent binary record
//   const parent = await BinaryUser.findOne({
//     position: parentPos,
//     hasPaid: true,
//   })
//     .populate("userId")
//     .session(session);

//   if (!parent) {
//     console.log(`❌ Parent not found or not active at position ${parentPos}`);
//     return results;
//   }
//   console.log(parent, "parentparentparent");
//   console.log("====================================");
//   console.log("👀 Parent Found:", {
//     username: parent.userId?.username,
//     level: parent.level,
//     hasPaid: parent.hasPaid,
//     hasUpgradedForLevel: parent.hasUpgradedForLevel,
//   });
//   console.log(
//     `✅ Found Parent (${
//       parent.userId.username || parent.userId._id
//     }) at Level ${parent.level}`
//   );

//   // Step 2: Check teamMembers of this level
//   const currentPlan = await Plan.findOne({ level: parent.level }).session(
//     session
//   );
//   console.log("📄 Current Plan:", {
//     level: parent.level,
//     teamMembers: currentPlan.teamMembers,
//     netProfit: currentPlan.netProfit,
//     upgrade: currentPlan.nextPlanPrice,
//   });
//   if (!currentPlan) {
//     console.log(`⚠️ No plan found for level ${parent.level}`);
//     return results;
//   }

//   // Count users currently at this same level
//   const totalUsersInThisLevel = await BinaryUser.countDocuments({
//     level: parent.level,
//     hasPaid: true,
//   }).session(session);

//   console.log(
//     `📊 Level ${parent.level} Users Count = ${totalUsersInThisLevel}/${currentPlan.teamMembers}`
//   );

//   // 🧠 Run income logic ONLY if level is full
//   if (totalUsersInThisLevel < currentPlan.teamMembers) {
//     console.log(`⏳ SKIP: Level ${parent.level} incomplete, so no nextPlanPrice.`, {
//       totalUsersInThisLevel,
//       required: currentPlan.teamMembers,
//     });
//     return results;
//   }

//   console.log(parent, "parentparent");
//   console.log(parent.hasUpgradedForLevel, "parent_hasUpgradedForLevel");
//   console.log(parent.level, "parent_level");
//   // Step 3: Upgrade logic — only once per completion
//   if (
//     !parent.hasUpgradedForLevel ||
//     parent.hasUpgradedForLevel !== parent.level
//   ) {
//     console.log(
//       `🚀 Upgrading parent ${
//         parent.userId.username || parent.userId._id
//       } to next level`
//     );
//     const nextLevel = parent.level + 1;
//     const nextPlan = await Plan.findOne({ level: nextLevel }).session(session);
//     console.log(
//       `🔼 Upgrading to Level ${nextLevel}, Upgrade Price: $${nextPlan.nextPlanPrice}`
//     );
//     // After upgrading parent to next level
//     if (nextPlan) {
//       parent.level = nextLevel;
//       parent.packageAmount = nextPlan.nextPlanPrice;
//       parent.hasUpgradedForLevel = nextLevel; // flag to prevent re-nextPlanPrice
//       await parent.save({ session });

//       // update user's currentBinaryPlan in UserModel
//       const user = await UserModel.findById(parent.userId).session(session);
//       if (user) {
//         user.currentBinaryPlan = nextPlan._id;
//         await user.save({ session });
//       }

//       console.log(`✅ Parent upgraded to level ${nextLevel}`);
//       ////////////////////////////////
//       // 🔥 Also update UserPlan
//       // 🔥 Create new UserPlan record instead of updating old one
//       await UserPlan.create(
//         [
//           {
//             userId: parent.userId,
//             planId: nextPlan._id,
//             isActive: true,
//             currentLevel: nextLevel,
//             purchasedAt: new Date(),
//             totalIncome: 0,
//             remainingIncome: 0,
//             teamCount: 0,
//             autoUpgraded: true,
//             meta: { upgradeFrom: parent.level - 1 },
//           },
//         ],
//         { session }
//       );

//       console.log(
//         `📈 New UserPlan created for Level ${nextLevel} (planId=${nextPlan._id})`
//       );

//       ///////////////////////////////
//     } else {
//       console.log(`⚠️ No plan found for next level (${nextLevel})`);
//     }
//   } else {
//     console.log(`ℹ️ Parent already upgraded for level ${parent.level}`);
//   }

//   // Step 4: Profit Distribution
//   const maxAllowedIncome = Number(currentPlan.netProfit || 0);
//   const alreadyReceived = Number(parent.binaryIncome || 0);
//   const safeAmount = Number(amount || 0);

//   console.log("====================================");
//   console.log("💰 [PROFIT CALCULATION START]");
//   console.log(`👤 Parent: ${parent.userId.username || parent.userId._id}`);
//   console.log(`📦 Net Profit Allowed: $${maxAllowedIncome}`);
//   console.log(`💵 Already Received: $${alreadyReceived}`);
//   console.log("====================================");

//   if (alreadyReceived < maxAllowedIncome) {
//     const allowedAmount = Math.min(
//       safeAmount,
//       maxAllowedIncome - alreadyReceived
//     );
//     console.log(`✅ Creditable profit amount = $${allowedAmount}`);

//     // Find or Create Wallet
//     let wallet = await Wallet.findOne({ user: parent.userId }).session(session);
//     if (!wallet) {
//       wallet = await Wallet.create(
//         [
//           {
//             user: parent.userId,
//             balance: 0,
//             binaryIncome: 0,
//             transactions: [],
//           },
//         ],
//         { session }
//       );
//       wallet = wallet[0];
//       console.log("🪙 New Wallet Created");
//     }

//     // Update wallet + parent income
//     wallet.binaryIncome += allowedAmount;
//     // wallet.balance += allowedAmount;
//     parent.binaryIncome += allowedAmount;

//     wallet.transactions.push({
//       type: "binary_profit",
//       amount: allowedAmount,
//       fromPosition: position,
//       date: new Date(),
//       meta: {
//         level: parent.level,
//         totalReceived: parent.binaryIncome,
//         maxAllowed: maxAllowedIncome,
//       },
//     });

//     await Promise.all([wallet.save({ session }), parent.save({ session })]);

//     console.log(
//       `💸 Profit Added: +$${allowedAmount} → Wallet=${wallet.balance}, BinaryIncome=${wallet.binaryIncome}`
//     );
//   } else {
//     console.log(`🛑 Max profit already received for this level`);
//   }

//   // Step 5: Move up to next parent (recursion)
//   console.log(`🔁 Moving up to grandparent from position ${parentPos}`);
//   const parentResults = await distributeIncome(parentPos, amount, session);
//   results.push(...parentResults);

//   console.log(`✅ DISTRIBUTE COMPLETED for position ${position}\n`);
//   return results;
// }

// // Helper to compute plan amount for a level (same formula as in seed)
// // function getPlanAmountForLevel(level, base = 5) {
// //   return base * Math.pow(2, level - 1);
// // }
