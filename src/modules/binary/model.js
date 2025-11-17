// models/BinaryUser.js
import mongoose from "mongoose";

/**
 * BinaryUser:
 * Each record = one node ($5 unit) in the binary tree.
 * userId: owner (same user can have many nodes)
 * position: unique numeric position in heap-style binary tree
 * parentPosition: cached parent position (floor(position/2))
 *
 * Urdu: har $5 ka ek node, position unique ho ga.
 */
const binaryUserSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    planId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UserStackingPlan",
      default: null,
    },
    planLevel: { type: Number, default: 1 }, // which level's node (10$,20$..)
    packageAmount: { type: Number, default: 5 }, // usually 5
    binaryIncome: { type: Number, default: 0 },
    hasPaid: { type: Boolean, default: true },
    position: { type: Number, unique: true, required: true, },
    currentPlanLevel: { type: Number, default: 1 },
    currentLevel: { type: Number, default: 1}, // current active binary level for this node
      // Track which downlines helped upgrade each level
  levelTrack: {
    type: Map,
    of: {
      upgradedMembers: { type: [mongoose.Schema.Types.ObjectId], default: [] }
    },
    default: {}
  },
    activeDownlines: {
      type: Map,
      of: Number, // key = levelNumber, value = number of users at that level
      default: {},
    },
     // Map to count how many direct children of this node have reached a specific level.
  // Example: levelCounts.get("2") === 1 means one child reached level 2.
  levelCounts: {
    type: Map,
    of: Number,
    default: {}, // mongoose Map stored as object internally
  },
  
    // optional: track if node completed all 10 levels
    completed: { type: Boolean, default: false },
    upgradeProgress: { type: Number, default: 0 }, // counts how many child nodes have activated
    parentPosition: { type: Number, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  
  { timestamps: true }
);

const BinaryUser =
  mongoose.models.BinaryUser || mongoose.model("BinaryUser", binaryUserSchema);
export default BinaryUser;
