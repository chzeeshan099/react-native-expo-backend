// models/Transaction.js
import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // beneficiary
    fromUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // who caused it
    type: { type: String, enum: ['mining', 'referral'], required: true },
    level: { type: Number, default: null }, // referral level (1..15)
    amount: { type: Number, required: true },
    createdAt: { type: Date, default: Date.now }
});

const Transaction = mongoose.models.Transaction || mongoose.model('Transaction', transactionSchema);
export default Transaction;
