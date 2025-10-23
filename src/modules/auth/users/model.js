import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    walletAddress: { type: String, unique: true, index: true, required: true },
    nonce: { type: String, required: true },
    referredBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    referralLink: String,
    image_url: String,
    status: {
      type: String,
      enum: ["inactive", "active"],
      default: "inactive",
    },
    miningTime: {
      type: Date,
      default: null,
    },
    token: String,
    directTeam: [
      { type: mongoose.Schema.Types.ObjectId, ref: "User", default: [] },
    ],
    binaryDirectTeam: [
      { type: mongoose.Schema.Types.ObjectId, ref: "User", default: [] },
    ],
    currentBinaryPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Plan",
      default: null,
    },
    wallet: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Wallet",
      unique: true,
      sparse: true,
    },
  },
  { timestamps: true }
);

// ✅ Add indexes after defining schema
userSchema.index({ referredBy: 1 }); // For faster referral tree lookups
// userSchema.index({ walletAddress: 1 }); // Optional but useful for wallet-based searches

const User = mongoose.model("User", userSchema);
export default User;
