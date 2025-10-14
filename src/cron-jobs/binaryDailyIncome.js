// import cron from "node-cron";
// import UserPlan from "../modules/binary/plans/UserPlan_model.js";
// import { releaseDaily } from "../modules/binary/binaryIncome.js";

// // Run every day at midnight
// cron.schedule("0 0 * * *", async () => {
//   try {
//     console.log("Starting daily binary income release...");

//     // Get all active user plans
//     const activePlans = await UserPlan.find({
//       isActive: true,
//       remainingIncome: { $gt: 0 },
//     });

//     // Process each plan
//     for (const plan of activePlans) {
//       try {
//         await releaseDaily(plan.userId, plan.currentLevel);
//       } catch (error) {
//         console.error(`Error processing plan ${plan._id}:`, error);
//         // Continue with next plan even if one fails
//         continue;
//       }
//     }

//     console.log("Completed daily binary income release");
//   } catch (error) {
//     console.error("Error in daily binary income cron:", error);
//   }
// });
