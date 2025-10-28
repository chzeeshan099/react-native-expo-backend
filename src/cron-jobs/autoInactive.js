// import cron from 'node-cron';
// import User from '../modules/auth/users/model.js';
// import { io } from '../server.js';
// ==========================
// CRON JOB FOR AUTO-INACTIVE
// ==========================
// 🕒 Cron job runs every 5 minutes
// Format: '*/5 * * * *' → every 5 minutes
// cron.schedule("*/5 * * * *", async () => {
//     try {
//         const MINING_COOLDOWN_MINUTES = 1;
//         console.log("🕒 Cron job triggered at:", new Date().toISOString());
//         const now = new Date();
//         const activeUsers = await User.find({ status: "active" });
//         console.log("🔍 Active users found:", activeUsers.length);
//         for (const user of activeUsers) {
//             if (!user.miningTime) continue;

//             const lastMining = new Date(user.miningTime);
//             const diffMinutes = (now - lastMining) / (1000 * 60);

//             if (diffMinutes >= MINING_COOLDOWN_MINUTES) {
//                 user.status = "inactive";
//                 await user.save();
//                 console.log('before_statusUpdated')
//                 // 🟢 Broadcast to all clients
//                 io.emit("statusUpdated", {
//                     userId: user._id,
//                     status: user.status,
//                     wallet: user.wallet,
//                     miningTime: user.miningTime
//                 });
//                 console.log('after_statusUpdated')

//                 console.log(`⏳ User ${user._id} status set to inactive & emitted`);
//             }
//         }
//     } catch (err) {
//         console.error("Cron job error:", err);
//     }
// });

