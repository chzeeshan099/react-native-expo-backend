import mongoose from 'mongoose';

// Wallet.js
const walletSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', unique: true },
    miningEarnings: { type: Number, default: 0.00 },
    referralEarnings: { type: Number, default: 0.00 },
    balance: { type: Number, default: 0.00 },
    stakingAmount: { type: Number, default: 10.00 },
    todayIncome: { type: Number, default: 0.00 },
    totalDeposit: { type: Number, default: 0.00 },
    totalWithdraw: { type: Number, default: 0.00 },
    binaryIncome: { type: Number, default: 0.00 },
    gamingIncome: { type: Number, default: 0.00 },
    todayIncomeDate: { type: Date, default: () => new Date() },
}, { timestamps: true });

export default mongoose.model('Wallet', walletSchema);