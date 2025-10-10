import mongoose from "mongoose";

const binaryUserSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    level: {
      type: Number,
      default: 1, // current binary level
    },

    packageAmount: {
      type: Number,
      default: 5, // plan amount
    },

    // Total binary profit credited to this binary entry (persisted so distribute logic
    // can check how much has already been given to this user on this level)
    binaryIncome: {
      type: Number,
      default: 0,
    },

    upgradeContributors: {
      type: Number,
      default: 0, // how many team members joined for current level
    },

    hasPaid: {
      type: Boolean,
      default: false, // user activated?
    },

    position: {
      type: Number,
      unique: true, // global tree index
    },

    // 🧠 NEW FIELD: To prevent re-upgrading or early income trigger
    hasUpgradedForLevel: {
      type: Number, // stores last level upgraded
      default: 0,
    },
  },
  { timestamps: true }
);

export default mongoose.model("BinaryUser", binaryUserSchema);
