import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    walletAddress: { type: String, unique: true, index: true, required: true },
    nonce: { type: String, required: true, }, // last issued nonce
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // jisne invite kiya
    referralLink: String, // apna referral link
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
    token: String, // JWT token
    directTeam: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }],
    binaryDirectTeam: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', default: [] }], // Binary phase direct members
    currentBinaryPlan: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', default: null }, // Currently active binary plan
    wallet: { type: mongoose.Schema.Types.ObjectId, ref: 'Wallet', unique: true, sparse: true }, // linked wallet
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);

export default User;
