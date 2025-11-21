// src/workers/binaryWorker.js
import pkg from "bullmq";
const { Worker } = pkg;
import redis from "../queues/redis.js";
import BinaryUser from "../modules/binary/model.js";
import { creditToWalletAndPlan } from "../utils/walletHelper.js";
import connectDB from "../config/db.js";
import dotenv from "dotenv";
import BinaryMeta from "../modules/model/binaryMeta.js";
import mongoose from "mongoose";

dotenv.config();
await connectDB();
console.log("✅ Binary Worker connected to DB & Redis");

// Level config
const LEVEL_AMOUNT = {
  1: 5,
  2: 10,
  3: 20,
  4: 40,
  5: 80,
  6: 160,
  7: 320,
  8: 640,
  9: 1280,
  10: 2560,
};
const REQUIRED_MEMBERS = {
  1: 0,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
  6: 32,
  7: 64,
  8: 128,
  9: 256,
  10: 512,
};

// Convert to ObjectId safely
function toObjectId(id) {
  if (!id) return null;
  return mongoose.Types.ObjectId.isValid(id)
    ? new mongoose.Types.ObjectId(id)
    : id;
}

/**
 * Efficient subtree counter:
 * - We want to count nodes in the descendant subtree of `rootPos`
 *   whose currentLevel >= minLevel (this is intentional per rule).
 * - Uses batching to reduce DB roundtrips.
 * - Only expands children for positions that exist in DB (to avoid exploring empty branches).
 */
async function countSubtreeNodesAtLevel(
  rootPos,
  minLevel,
  maxNodes = 20000,
  batchSize = 200
) {
  if (!rootPos) return 0;
  const q = [rootPos * 2, rootPos * 2 + 1];
  let count = 0,
    seen = 0;

  while (q.length) {
    const batch = q.splice(0, batchSize);
    seen += batch.length;
    if (seen > maxNodes) break;

    const nodes = await BinaryUser.find({ position: { $in: batch } })
      .select("position currentLevel")
      .lean();
    if (!nodes || nodes.length === 0) continue;

    // count nodes meeting minLevel
    for (const n of nodes) {
      const lvl = n.currentLevel || 1;
      if (lvl >= minLevel) count++;
    }

    // expand only positions that exist in DB (avoid exploring void areas)
    const foundPositions = new Set(nodes.map((n) => n.position));
    for (const pos of Array.from(foundPositions)) {
      q.push(pos * 2, pos * 2 + 1);
    }
  }

  return count;
}

/**
 * processAncestor:
 * - Checks ancestor currentLevel = k
 * - Counts subtree nodes with currentLevel >= k
 * - If count >= REQUIRED_MEMBERS[k+1] => attempts atomic upgrade to k+1
 *
 * NOTE: This function DOES NOT recursively call parent — worker will climb parent chain.
 */
async function processAncestor(ancestorPos) {
  try {
    const ancestor = await BinaryUser.findOne({ position: ancestorPos });
    if (!ancestor) return;

    const currentLevel = ancestor.currentLevel || 1;
    const nextLevel = currentLevel + 1;
    if (nextLevel > 10) return;

    const requiredNodes = REQUIRED_MEMBERS[nextLevel];
    // IMPORTANT: count nodes that have at least currentLevel (not nextLevel)
    const count = await countSubtreeNodesAtLevel(ancestorPos, currentLevel);

    console.log(
      `Ancestor pos=${ancestorPos} Current=${currentLevel} Next=${nextLevel} Required=${requiredNodes} Got=${count}`
    );

    if (count < requiredNodes) return; // Not enough nodes, no upgrade

    // Atomic upgrade: only set level to nextLevel if currentLevel still equals what we read
    console.log(nextLevel,'nextLevelnextLevelnextLevel')
    console.log(LEVEL_AMOUNT[nextLevel],'LEVEL_AMOUNT_[nextLevel]_LEVEL_AMOUNT_[nextLevel]')
    const updated = await BinaryUser.findOneAndUpdate(
      { _id: ancestor._id, currentLevel: currentLevel }, // conditional
      { $set: { 
        currentLevel: nextLevel,
        packageAmount: LEVEL_AMOUNT[nextLevel]
       } },
      { new: true }
    );

    if (!updated) {
      // some other process likely upgraded concurrently; skip
      console.log(
        `Ancestor pos=${ancestorPos} upgrade skipped (concurrent update)`
      );
      return;
    }

    // Create meta audit
    await BinaryMeta.create({
      nodeId: toObjectId(ancestor._id),
      userId: toObjectId(ancestor.userId),
      event: "auto_upgrade",
      detail: {
        fromLevel: currentLevel,
        toLevel: nextLevel,
        subtreeCount: count,
        position: ancestorPos,
      },
    });
  // ------------------------------
    // NEW UPGRADE + WALLET LOGIC
    // ------------------------------

   // Subtree se total earning (jitne members × unka level amount)
    const totalIncome = requiredNodes * LEVEL_AMOUNT[currentLevel];

    // Next level plan ki price
    const upgradeCost = LEVEL_AMOUNT[nextLevel];

    // Wallet me jane wali earning (agar extra ho)
    const walletAmount = totalIncome - upgradeCost;

     console.log(
      `Income=${totalIncome} | Cost=${upgradeCost} | Wallet=${walletAmount}`
      );
   
    if (walletAmount > 0) {
      await creditToWalletAndPlan(
        toObjectId(ancestor.userId),
        walletAmount,
        "binary_income",
        { fromPosition: ancestorPos, level: nextLevel }
      );
    }

    console.log(
      `Ancestor pos=${ancestorPos} upgraded ${currentLevel} -> ${nextLevel}`
    );
  } catch (err) {
    console.error("processAncestor error:", err);
  }
}

// Main worker (queue name must match where you add jobs)
const worker = new Worker(
  "upgradeQueue",
  async (job) => {
    const { nodeId, position, userId, reachedLevel } = job.data;
    console.log(`\n🔹 New Node: pos=${position}, user=${userId}`);
    let parentPos = Math.floor(position / 2),
      hop = 0;
    const MAX_HOPS = 40; // make it larger if deep climbs needed

    while (parentPos >= 1 && hop < MAX_HOPS) {
      await processAncestor(parentPos);
      parentPos = Math.floor(parentPos / 2);
      hop++;
    }

    console.log("===== JOB FINISHED =====\n");
    return { ok: true };
  },
  { connection: redis, concurrency: 100 }
);

worker.on("completed", (job) => console.log("✔ JOB COMPLETED:", job.id));
worker.on("failed", (job, err) =>
  console.error("❌ JOB FAILED:", err?.message || err)
);

export default worker;
