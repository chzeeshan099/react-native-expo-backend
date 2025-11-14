import mongoose from "mongoose";

const BinaryMetaSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  level: { type: Number, default: 1 }, // current binary level for that user
  sumAtLevel: { type: Number, default: 0 }, // sum of direct child credits at this level (used for upgrade)
  updatedAt: { type: Date, default: Date.now },
});

BinaryMetaSchema.pre("save", function (next) {
  this.updatedAt = Date.now();
  next();
});

const BinaryMeta = mongoose.model("BinaryMeta", BinaryMetaSchema);
export default BinaryMeta;
