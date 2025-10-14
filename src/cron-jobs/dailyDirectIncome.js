// import cron from 'node-cron';
// import User from '../modules/auth/users/model.js';
// import Wallet from '../modules/wallet/model.js';
// import BinaryUser from '../modules/binary/model.js';
// import { getLevelIncome } from './getLevelIncome.js';

// // Run every 5 minutes Dubai time
// cron.schedule('*/2 * * * *', async () => {
//     try {
//         console.log('🌙 Daily direct income job started:', new Date().toISOString());
//         // Find all binary users at level 2 or above
//         const eligibleBinaryUsers = await BinaryUser.find({ level: { $gte: 2 } });
//         for (const binaryUser of eligibleBinaryUsers) {
//             // Find the main user
//             const user = await User.findById(binaryUser.userId);
//             if (!user) continue;
//             let wallet = await Wallet.findOne({ user: user._id });
//             if (!wallet) {
//                 wallet = await Wallet.create({ user: user._id, balance: 0 });
//             }
//             // Handle all pending levels for this user
//             for (let lvl = 2; lvl <= binaryUser.level; lvl++) {
//                 const levelIncome = getLevelIncome(lvl);
//                 const released = wallet.transactions
//                     .filter(tx => tx.type === 'direct_daily' && tx.level === lvl)
//                     .reduce((sum, tx) => sum + (tx.amount || 0), 0);
//                 const lossReleased = wallet.transactions
//                     .filter(tx => tx.type === 'loss_daily' && tx.level === lvl)
//                     .reduce((sum, tx) => sum + (tx.amount || 0), 0);
//                 // If direct member condition fulfilled
//                 if (user.binaryDirectTeam && user.binaryDirectTeam.length >= 1) {
//                     if (released < levelIncome) {
//                         const toRelease = Math.min(2, levelIncome - released);
//                         console.log(toRelease,'toReleasetoReleasetoReleasetoRelease')
//                         // Only release if binaryIncome is available
//                         if ((wallet.binaryIncome || 0) >= toRelease) {
//                             wallet.balance = (wallet.balance || 0) + toRelease;
//                             wallet.binaryIncome = (wallet.binaryIncome || 0) - toRelease;
//                             wallet.transactions.push({ type: 'direct_daily', amount: toRelease, level: lvl, date: new Date() });
//                             await wallet.save();
//                             console.log(`✅ $${toRelease} released to user ${user._id} (level ${lvl}) from binaryIncome`);
//                         } else {
//                             console.log(`⚠️ Not enough binaryIncome to release $${toRelease} for user ${user._id} (level ${lvl})`);
//                         }
//                     }
//                 } else {
//                     // If not fulfilled, add to lossIncome
//                     if (released + lossReleased < levelIncome) {
//                         const toLoss = Math.min(2, levelIncome - (released + lossReleased));
//                         wallet.lossIncome = (wallet.lossIncome || 0) + toLoss;
//                         wallet.transactions.push({ type: 'loss_daily', amount: toLoss, level: lvl, date: new Date() });
//                         await wallet.save();
//                         console.log(`❌ $${toLoss} added to lossIncome for user ${user._id} (level ${lvl})`);
//                     }
//                 }
//             }
//         }
//         console.log('🌙 Daily direct income job completed');
//     } catch (err) {
//         console.error('❌ Error in daily direct income job:', err);
//     }
// }, {
//     timezone: 'Asia/Dubai',
// });
