import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    walletAddress: { type: String, unique: true, index: true, required: true },
    nonce: { type: String, required: true, }, // last issued nonce
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // jisne invite kiya
    referralLink: String, // apna referral link
    wallet: {
      miningEarnings: { type: Number, default: 0 },
      referralEarnings: { type: Number, default: 0 },
      balance: { type: Number, default: 0 },
      stakingAmount: { type: Number, default: 10 },
      todayIncome: { type: Number, default: 0 },
      totalDeposit: { type: Number, default: 0 }, 
      totalWithdraw: { type: Number, default: 0 },
      todayIncomeDate: { type: Date, default: () => new Date() },
    },

    image_url: String,
    status: {
      type: String,
      enum: ['inactive', 'active'],
      default: 'inactive'
    },
    miningTime: {
      type: Date,
      default: null
    },
    directTeam: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);

export default User;
