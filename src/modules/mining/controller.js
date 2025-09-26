import agenda from '../../queues/MiningReferralQueue.js';
import { io } from '../../server.js';
import User from '../auth/users/model.js';
import Transaction from '../transaction/model.js';
import { ethers } from 'ethers';

const MINING_COOLDOWN_MINUTES = 1;
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL);
const PLATFORM_FEE_ADDRESS = (process.env.PLATFORM_FEE_ADDRESS || "").toLowerCase();
const FEE_AMOUNT_BN = ethers.parseUnits("0.00001", "ether");
const MIN_CONFIRMATIONS = parseInt(process.env.MIN_FEE_CONFIRMATIONS, 10);
export const miningController = async (req, res) => {
    try {
        console.log(req.body, 'req.bodyreq.body')
        const { userId, amount, miningTime, feeTxHash, walletAddress } = req.body;
        console.log(userId, 'userIduserId')
        console.log(amount, 'miningAmountminingAmount')
        console.log(miningTime, 'miningTimeminingTime')
        console.log(feeTxHash, 'feeTxHashfeeTxHash')
        console.log(walletAddress, 'walletAddresswalletAddress')
        // Debug log (optional)
        console.log("REQ BODY ===>", req.body, "amount typeof:", typeof amount);

        // ✅ Individual validations
        if (!userId) {
            return res.status(400).json({ error: '❌ userId is required' });
        }

        if (!walletAddress) {
            return res.status(400).json({ error: '❌ walletAddress is required' });
        }

        // amount must be number and > 0
        const miningAmountNum = Number(amount);
        if (isNaN(miningAmountNum)) {
            return res.status(400).json({ error: '❌ amount must be a valid number' });
        }

        if (miningAmountNum <= 0) {
            return res.status(400).json({ error: '❌ amount must be greater than 0' });
        }

        if (!miningTime) {
            return res.status(400).json({ error: '❌ miningTime is required' });
        }

        // miningTime valid date check
        if (isNaN(new Date(miningTime).getTime())) {
            return res.status(400).json({ error: '❌ miningTime must be a valid date' });
        }

        if (!feeTxHash) {
            return res.status(400).json({ error: '❌ feeTxHash is required' });
        }


        const miner = await User.findById(userId);
        if (!miner) return res.status(404).json({ error: 'miner not found' });
        // Cooldown check
        const now = new Date(miningTime);
        const lastMining = miner.miningTime ? new Date(miner.miningTime) : null;
        const diffMinutes = lastMining ? (now - lastMining) / (1000 * 60) : Infinity;

        if (diffMinutes < MINING_COOLDOWN_MINUTES) {
            return res.status(400).json({
                error: `Mining not allowed. ${MINING_COOLDOWN_MINUTES} minutes not completed yet.`
            });
        }
        // Prevent replay: check if feeTxHash is already used
        const existingFee = await Transaction.findOne({ txHash: feeTxHash, type: 'fee' });
        if (existingFee) {
            return res.status(400).json({ error: 'Fee transaction already used' });
        }

        // ------------- VERIFY ON-CHAIN -------------
        const tx = await provider.getTransaction(feeTxHash);
        if (!tx) {
            return res.status(400).json({ error: 'Fee transaction not found on chain' });
        }

        // Ensure tx.from belongs to miner (either passed walletAddress or miner.walletAddress)
        const fromAddress = (tx.from || "").toLowerCase();
        const expectedFrom = (walletAddress || miner.walletAddress || "").toLowerCase();
        if (!fromAddress || expectedFrom !== fromAddress) {
            return res.status(400).json({ error: 'Fee tx sender mismatch' });
        }

        const toAddress = (tx.to || "").toLowerCase();
        if (toAddress !== PLATFORM_FEE_ADDRESS) {
            return res.status(400).json({ error: 'Fee tx receiver mismatch' });
        }

        // value check (BigInt compare in ethers v6)
        if (!tx.value || tx.value !== FEE_AMOUNT_BN) {
            console.log("TX VALUE:", tx.value.toString(), "EXPECTED:", FEE_AMOUNT_BN.toString());
            return res.status(400).json({ error: 'Fee tx amount mismatch' });
        }


        // Receipt & confirmations
        const receipt = await provider.getTransactionReceipt(feeTxHash);
        if (!receipt || receipt.status !== 1) {
            return res.status(400).json({ error: 'Fee tx not mined or reverted' });
        }
        if (MIN_CONFIRMATIONS > 0) {
            const latestBlock = await provider.getBlockNumber();
            const confirmations = latestBlock - receipt.blockNumber + 1;
            if (confirmations < MIN_CONFIRMATIONS) {
                return res.status(400).json({ error: `Fee tx needs ${MIN_CONFIRMATIONS} confirmations. Currently ${confirmations}` });
            }
        }
        // ------------- END VERIFY ---------------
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
            amount,
            txHash: null,
            createdAt: new Date(),
        });
        // to see jobs in agenda
        // const jobs = await agenda.jobs({ name: 'referralBonus' });
        // console.log(jobs, 'jobsjobs');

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
            miningTime: miner.miningTime,
            userId: miner._id.toString(),
            referredBy: miner.referredBy,
            walletAddress: miner.walletAddress,
        });
    } catch (err) {
        console.error('Mining error:', err);
        return res.status(500).json({ error: 'internal_server_error', detail: err.message });
    }
};

