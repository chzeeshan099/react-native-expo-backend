import { io } from '../../server.js';
import User from '../auth/users/model.js';
import Transaction from '../transaction/model.js';

// Configure mining cooldown time (in minutes)
const MINING_COOLDOWN_MINUTES = 3; // 👈 Example: 120 minutes = 2 hours (change this to any minutes you want)

// Configure referral reward per level (either fixed amounts or percentage of mining amount)
const REF_PERCENT_PER_LEVEL = [
    0.01, // Level 1 → 1% of mining amount
    0.01, // Level 2 → 1% of mining amount
    0.01, // Level 3 → 1% of mining amount
    0.01, // Level 4 → 1% of mining amount
    0.01, // Level 5 → 1% of mining amount
    0.01, // Level 6 → 1% of mining amount
    0.01, // Level 7 → 1% of mining amount
    0.01, // Level 8 → 1% of mining amount
    0.01, // Level 9 → 1% of mining amount
    0.01, // Level 10 → 1% of mining amount
    0.01, // Level 11 → 1% of mining amount
    0.01, // Level 12 → 1% of mining amount
    0.01, // Level 13 → 1% of mining amount
    0.01, // Level 14 → 1% of mining amount
    0.01  // Level 15 → 1% of mining amount
];


export const miningController = async (req, res) => {
    try {
        const { userId, amount, miningTime } = req.body;
        console.log(userId, amount, miningTime, 'userId_amount_miningTime in miningController');
        if (!userId || typeof amount !== 'number' || amount <= 0 || !miningTime) {
            return res.status(400).json({ error: 'userId, valid amount, and miningTime required' });
        }

        // 1) find miner
        const miner = await User.findById(userId);
        if (!miner) return res.status(404).json({ error: 'miner not found' });

        // 2) Check miningTime and status
        const now = new Date(miningTime);
        let canMine = false;
        if (!miner.miningTime) {
            // First time mining
            canMine = true;
        } else {
            const lastMining = new Date(miner.miningTime);
            const diffMinutes = (now - lastMining) / (1000 * 60); // ⏱ Difference in minutes
            if (diffMinutes >= MINING_COOLDOWN_MINUTES) {
                canMine = true;
                // If cooldown time has passed and user hasn't mined, set status to inactive before mining
                if (miner.status === 'active') {
                    miner.status = 'inactive';
                    await miner.save();
                    io.to(miner._id.toString()).emit('statusUpdated', {
                        status: miner.status
                    });
                }
            }
        }

        if (!canMine) {
            // Not enough time passed
            return res.status(400).json({
                error: `Mining not allowed. ${MINING_COOLDOWN_MINUTES} minutes not completed yet.`
            });
        }

        // 3) update miner wallet, miningTime, status
        miner.wallet.miningEarnings += amount;
        miner.wallet.balance += amount;
        miner.miningTime = now;
        miner.status = 'active';
        await miner.save();
        console.log('Emitting wallet update to:', miner._id.toString());
        // Emit wallet and status update to miner
        io.to(miner._id.toString()).emit('walletUpdated', {
            miningEarnings: miner.wallet.miningEarnings,
            balance: miner.wallet.balance,
            status: miner.status,
            miningTime: miner.miningTime
        });

        // record miner transaction
        await Transaction.create({
            userId: miner._id,
            fromUserId: miner._id,
            type: 'mining',
            amount: amount
        });

        // 4) distribute referral bonuses up to 15 levels
        let current = miner;
        let level = 1;
        while (current && current.referredBy && level <= 15) {
            const upline = await User.findById(current.referredBy);
            if (!upline) break;

            const percent = REF_PERCENT_PER_LEVEL[level - 1] ?? 0;
            const bonus = +(amount * percent).toFixed(8); // rounding to avoid long floats

            if (bonus > 0) {
                upline.wallet.referralEarnings += bonus;
                upline.wallet.balance += bonus;
                await upline.save();

                // Emit wallet update to upline
                io.to(upline._id.toString()).emit('walletUpdated', {
                    referralEarnings: upline.wallet.referralEarnings,
                    balance: upline.wallet.balance
                });

                await Transaction.create({
                    userId: upline._id,
                    fromUserId: miner._id,
                    type: 'referral',
                    level,
                    amount: bonus
                });
            }

            current = upline;
            level++;
        }

        // 5) Return updated miner wallet and status
        const updatedMiner = await User.findById(userId).select('wallet status miningTime');

        return res.json({
            success: true,
            message: '🎉 You collected coins!',
            wallet: updatedMiner.wallet,
            status: updatedMiner.status,
            miningTime: updatedMiner.miningTime
        });
    } catch (err) {
        console.error('Mining error:', err);
        return res.status(500).json({ error: 'internal_server_error', detail: err.message });
    }
};
