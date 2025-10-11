import mongoose from 'mongoose';
const txSchema = new mongoose.Schema({
    type: { type: String, enum: ['upgrade', 'profit', 'direct', 'binary_match','binary_profit', "direct_daily", 'credit','loss_daily'], required: true },
    amount: { type: Number, required: true },
    date: { type: Date, default: Date.now },
    meta: { type: Object, default: {} }
});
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
    lossIncome: { type: Number, default: 0.00 }, // Missed income due to direct member condition not fulfilled
    todayIncomeDate: { type: Date, default: () => new Date() },
    transactions: [txSchema]
}, { timestamps: true });

export default mongoose.model('Wallet', walletSchema);