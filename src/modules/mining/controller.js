
import { io } from '../../server.js';
import User from '../auth/users/model.js';
import Transaction from '../transaction/model.js';

// Configure referral reward per level (either fixed amounts or percentage of mining amount)
const REF_PERCENT_PER_LEVEL = [
    0.10, // level 1 -> 10% of mining amount
    0.05, // level 2 -> 5%
    0.03, // level 3 -> 3%
    0.02, // 4
    0.02, // 5
    0.01, // 6
    0.01, // 7
    0.005, // 8
    0.005, // 9
    0.005, // 10
    0.002, // 11
    0.002, // 12
    0.001, // 13
    0.001, // 14
    0.001  // 15
];

export const miningController = async (req, res) => {
    try {
        const { userId, amount } = req.body;
        console.log(userId, amount, 'userId_amount in miningController');
        if (!userId || typeof amount !== 'number' || amount <= 0) {
            return res.status(400).json({ error: 'userId and valid amount required' });
        }

        // 1) find miner
        const miner = await User.findById(userId);
        if (!miner) return res.status(404).json({ error: 'miner not found' });


        // 2) update miner wallet
        miner.wallet.miningEarnings += amount;
        miner.wallet.balance += amount;
        await miner.save();

        // Emit wallet update to miner
        io.to(miner._id.toString()).emit('walletUpdated', {
            miningEarnings: miner.wallet.miningEarnings,
            balance: miner.wallet.balance
        });

        // record miner transaction
        await Transaction.create({
            userId: miner._id,
            fromUserId: miner._id,
            type: 'mining',
            amount: amount
        });

        // 3) distribute referral bonuses up to 15 levels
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

        // 4) Return updated miner wallet (frontend will refresh page to see changes)
        const updatedMiner = await User.findById(userId).select('wallet');

        return res.json({
            success: true,
            message: 'Mining processed synchronously',
            wallet: updatedMiner.wallet
        });
    } catch (err) {
        console.error('Mining error:', err);
        return res.status(500).json({ error: 'internal_server_error', detail: err.message });
    }
}