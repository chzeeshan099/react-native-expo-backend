import mongoose from "mongoose";

const binaryUserSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  level: { type: Number, default: 1 },               // current binary level
  packageAmount: { type: Number, default: 5 },       // plan amount
  upgradeContributors: { type: Number, default: 0 },
  hasPaid: { type: Boolean, default: false },        // user activated?
  position: { type: Number, unique: true },          // global tree index
}, { timestamps: true });

export default mongoose.model("BinaryUser", binaryUserSchema);
