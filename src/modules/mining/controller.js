import agenda from '../../queues/MiningReferralQueue.js';
import { io } from '../../server.js';
import User from '../auth/users/model.js';
import Transaction from '../transaction/model.js';

const MINING_COOLDOWN_MINUTES = 1;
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
        // ✅ Reset todayIncome if date changed
        const today = new Date().toDateString();
        const lastDate = miner.wallet.todayIncomeDate
            ? new Date(miner.wallet.todayIncomeDate).toDateString()
            : null;

        if (lastDate !== today) {
            miner.wallet.todayIncome = 0;
            miner.wallet.todayIncomeDate = new Date();
        }

        // ✅ Add mining earnings & todayIncome
        miner.wallet.miningEarnings += amount;
        miner.wallet.balance += amount;
        miner.wallet.todayIncome += amount;
        miner.miningTime = now;
        miner.status = 'active';
        await miner.save();

        // Emit wallet update once
        io.to(miner._id.toString()).emit('walletUpdated', {
            wallet: miner.wallet,
            status: miner.status,
            miningTime: miner.miningTime,
            userId: miner._id.toString(),
            referredBy: miner.referredBy,
            walletAddress: miner.walletAddress,
        });

        await Transaction.create({
            userId: miner._id,
            fromUserId: miner._id,
            type: 'mining',
            amount
        });
        const jobs = await agenda.jobs({ name: 'referralBonus' });
        console.log(jobs, 'jobsjobs'); // Array of job objects
        // ✅ Job queue wallet upliners update in background jobs 
        agenda.now("referralBonus", {
            minerId: miner._id,
            amount,
        })
            .catch((err) => {
                console.error("Failed to schedule referralBonus job in Agenda:", err);
            });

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

