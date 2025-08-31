import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    walletAddress: { type: String, unique: true, index: true, required: true },
    referralCode: { type: String },
    nonce: { type: String, required: true, }, // last issued nonce
    referredBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // jisne invite kiya
    referralLink: String, // apna referral link
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);

export default User;
