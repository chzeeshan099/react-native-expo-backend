import { miningReferralQueue } from '../../queues/MiningReferralQueue.js';
import { io } from '../../server.js';
import User from '../auth/users/model.js';
import Transaction from '../transaction/model.js';
import cron from 'node-cron';

const MINING_COOLDOWN_MINUTES = 3;
const REF_PERCENT_PER_LEVEL = Array(15).fill(0.01);

export const miningController = async (req, res) => {
    try {
        const { userId, amount, miningTime } = req.body;
        if (!userId || typeof amount !== 'number' || amount <= 0 || !miningTime) {
            return res.status(400).json({ error: 'userId, valid amount, and miningTime required' });
        }

        const miner = await User.findById(userId);
        if (!miner) return res.status(404).json({ error: 'miner not found' });

        const now = new Date(miningTime);
        const lastMining = miner.miningTime ? new Date(miner.miningTime) : null;
        const diffMinutes = lastMining ? (now - lastMining) / (1000 * 60) : Infinity;

        if (diffMinutes < MINING_COOLDOWN_MINUTES) {
            return res.status(400).json({
                error: `Mining not allowed. ${MINING_COOLDOWN_MINUTES} minutes not completed yet.`
            });
        }

        // ✅ Update miner wallet in one go
        miner.wallet.miningEarnings += amount;
        miner.wallet.balance += amount;
        miner.miningTime = now;
        miner.status = 'active';
        await miner.save();

        // Emit wallet update once
        io.to(miner._id.toString()).emit('walletUpdated', {
            wallet: miner.wallet,
            status: miner.status,
            miningTime: miner.miningTime
        });

        await Transaction.create({
            userId: miner._id,
            fromUserId: miner._id,
            type: 'mining',
            amount
        });

        // ✅ Referral bonus loop
        // let current = miner;
        // let level = 1;
        // while (current?.referredBy && level <= 15) {
        //     const upline = await User.findById(current.referredBy);
        //     if (!upline) break;

        //     if (upline.status === 'active') {
        //         const bonus = +(amount * (REF_PERCENT_PER_LEVEL[level - 1] || 0)).toFixed(8);
        //         if (bonus > 0) {
        //             upline.wallet.referralEarnings += bonus;
        //             upline.wallet.balance += bonus;
        //             await upline.save();

        //             io.to(upline._id.toString()).emit('walletUpdated', {
        //                 wallet: upline.wallet
        //             });

        //             await Transaction.create({
        //                 userId: upline._id,
        //                 fromUserId: miner._id,
        //                 type: 'referral',
        //                 level,
        //                 amount: bonus
        //             });

        //             console.log(`💸 Commission: Level ${level} → ${upline._id} got ${bonus}`);
        //         }
        //     } else {
        //         console.log(`⛔ Commission skipped: Level ${level} → ${upline._id} is inactive`);
        //     }
        //     current = upline;
        //     level++;
        // }
        ////////////////////////////////////////////////////////////////////////////////////////
        // ✅ Job queue me upliners ka kaam dal do
        await miningReferralQueue.add("miningReferralBonusQueue", {
            minerId: miner._id,
            amount,
        });
        ///////////////////////////////////////////////////////////////////////////////////////

        return res.json({
            success: true,
            message: '🎉 Mining successful! Referral bonuses will be processed in background.',
            wallet: miner.wallet,
            status: miner.status,
            miningTime: miner.miningTime
        });
    } catch (err) {
        console.error('Mining error:', err);
        return res.status(500).json({ error: 'internal_server_error', detail: err.message });
    }
};

// ==========================
// CRON JOB FOR AUTO-INACTIVE
// ==========================
// 🕒 Cron job runs every 5 minutes
// Format: '*/5 * * * *' → every 5 minutes
cron.schedule("*/5 * * * *", async () => {
    try {
        console.log("🕒 Cron job triggered at:", new Date().toISOString());
        const now = new Date();
        const activeUsers = await User.find({ status: "active" });
        console.log("🔍 Active users found:", activeUsers.length);
        for (const user of activeUsers) {
            if (!user.miningTime) continue;

            const lastMining = new Date(user.miningTime);
            const diffMinutes = (now - lastMining) / (1000 * 60);

            if (diffMinutes >= MINING_COOLDOWN_MINUTES) {
                user.status = "inactive";
                await user.save();
                console.log('before_statusUpdated')
                // 🟢 Broadcast to all clients
                io.emit("statusUpdated", {
                    userId: user._id,
                    status: user.status,
                    wallet: user.wallet,
                    miningTime: user.miningTime
                });
                console.log('after_statusUpdated')

                console.log(`⏳ User ${user._id} status set to inactive & emitted`);
            }
        }
    } catch (err) {
        console.error("Cron job error:", err);
    }
});

