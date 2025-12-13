// models/BinaryUser.js
import mongoose from "mongoose";

/**
 * BinaryUser:
 * Each record = one node ($5 unit) in the binary tree.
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
    base36NodeId:{ type: String, unique: true, required: true,index: true }, // NEW UNIQUE BASE36 ID
    planLevel: { type: Number, default: 1 }, // which plan level user purchased
    packageAmount: { type: Number, default: 5 }, // usually 5
    binaryIncome: { type: Number, default: 0 },
    hasPaid: { type: Boolean, default: true },
    position: { type: Number, unique: true, required: true },
    currentLevel: { type: Number, default: 1 }, // current active binary level for this node
    planName: { type: String, default: "Beginner" }, // name of the plan at current level
    maxIncome: { type: Number, default: 0 },  
    earnedIncome: { type: Number, default: 0 },
    belowTotalNodes: { type: Number, default: 0 },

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
    levelCounts: {
      type: Map,
      of: Number,
      default: {},
    },

    // optional: track if node completed all 10 levels
    completeUpgraded: { type: Boolean, default: false },
    upgradeProgress: { type: Number, default: 0 }, // counts how many child nodes have activated
    parentPosition: { type: Number, default: null },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// index for position for fast lookup
binaryUserSchema.index({ position: 1 });

// ensure parentPosition is set if not provided
binaryUserSchema.pre("save", function (next) {
  if (!this.parentPosition && this.position) {
    this.parentPosition = this.position > 1 ? Math.floor(this.position / 2) : null;
  }
  if (!this.currentLevel) this.currentLevel = 1;
  next();
});

const BinaryUser = mongoose.models.BinaryUser || mongoose.model("BinaryUser", binaryUserSchema);
export default BinaryUser;
