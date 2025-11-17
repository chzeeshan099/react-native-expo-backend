// src/modules/model/binaryMeta.js
import mongoose from "mongoose";

/**
 * BinaryMeta - optional per-node metadata and audit.
 * We create this to store node-level events if needed.
 */
const schema = new mongoose.Schema({
  nodeId: { type: mongoose.Schema.Types.ObjectId, ref: "BinaryUser", required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  event: { type: String, default: "created" }, // created, upgrade, income_credited ...
  detail: { type: Object, default: {} },
  createdAt: { type: Date, default: Date.now }
});

const BinaryMeta = mongoose.models.BinaryMeta || mongoose.model("BinaryMeta", schema);
export default BinaryMeta;
