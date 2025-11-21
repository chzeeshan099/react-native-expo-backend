// models/Transaction.js
import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // beneficiary
    fromUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // who caused it
    type: { type: String, enum: ['mining_fee', 'referral','plan_buy','mining_commession','binary_income'], required: true },
    level: { type: Number, default: null }, // referral level (1..15)
    amount: { type: Number, required: true },
    txHash: { type: String, index: true, unique: false, default: null }, // unique false if on-chain and off-chain both exist
    fromAddress: String,
    toAddress: String,
    blockNumber: Number,
    confirmations: Number,
    createdAt: { type: Date, default: Date.now }
});

const Transaction = mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);
export default Transaction;
