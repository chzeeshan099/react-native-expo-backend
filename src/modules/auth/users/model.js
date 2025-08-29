import mongoose from 'mongoose';

const userSchema = new mongoose.Schema(
  {
    walletAddress: { type: String, unique: true, index: true, required: true },
    referralCode: { type: String },
    nonce: { type: String, required: true, }, // last issued nonce
    email: { type: String, required: false },
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);

export default User;
