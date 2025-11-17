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

console.log("🔍 Starting Binary Worker...");
console.log("🔍 Checking env...");
console.log("MONGO_URI:", !!process.env.MONGO_URI);
console.log("REDIS_URL:", !!process.env.REDIS_URL);

try {
  await connectDB();
  console.log("✅ Database connected in worker");
} catch (error) {
  console.error("❌ Failed to connect database in worker:", error.message);
  process.exit(1);
}

/**
 * Level configuration
 */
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
  10: 2560
};

const REQUIRED_MEMBERS = {
  1: 0,   // base
  2: 2,
  3: 10,
  4: 18,
  5: 46,
  6: 114,
  7: 242,
  8: 482,
  9: 986,
  10: 2010
};

/**
 * countSubtreeNodes(rootPos)
 * BFS over descendant positions and count the number of existing nodes.
 * This counts nodes regardless of their currentLevel (per your requirement).
 * We do not include the rootPos itself (we count only descendants).
 */
async function countSubtreeNodes(rootPos, maxNodes = 20000) {
  const queue = [rootPos * 2, rootPos * 2 + 1];
  let count = 0;
  let seen = 0;

  while (queue.length) {
    const pos = queue.shift();
    seen++;
    if (seen > maxNodes) {
      console.warn("⚠ Subtree traversal hit maxNodes, stopping to avoid runaway");
      break;
    }

    const node = await BinaryUser.findOne({ position: pos }).select("position");
    if (!node) continue;

    // Count this descendant node
    count++;

    // enqueue its children positions
    queue.push(pos * 2, pos * 2 + 1);
  }

  return count;
}

/**
 * processAncestor(ancestorPos)
 * - Checks ancestor's currentLevel
 * - If ancestor has enough subtree members to trigger upgrade (REQUIRED_MEMBERS[nextLevel]),
 *   it upgrades ancestor.currentLevel -> nextLevel and credits leftover to the ancestor's wallet.
 * - Then recursively checks the parent.
 */
async function processAncestor(ancestorPos) {
  try {
    const ancestor = await BinaryUser.findOne({ position: ancestorPos });
    if (!ancestor) {
      // nothing to do
      return;
    }

    const currentLevel = ancestor.currentLevel || 1;
    const nextLevel = currentLevel + 1;

    if (nextLevel > 10) {
      // already max
      return;
    }

    const requiredNodes = REQUIRED_MEMBERS[nextLevel] || 0;
    const upgradeCost = LEVEL_AMOUNT[nextLevel] || 0;

    // count actual descendant nodes (not including the ancestor itself)
    const gotNodes = await countSubtreeNodes(ancestorPos);

    console.log(`Checking ancestor pos=${ancestorPos}`);
    console.log(`CurrentLevel=${currentLevel}, NextLevel=${nextLevel}`);
    console.log(`Required nodes=${requiredNodes}, Got nodes=${gotNodes}`);

    if (requiredNodes <= 0) {
      // nothing to do for strange config
      return;
    }

    if (gotNodes < requiredNodes) {
      // Not enough descendant nodes present yet
      console.log(`Not enough nodes for pos=${ancestorPos}. Need ${requiredNodes}, have ${gotNodes}`);
      return;
    }

    // Enough descendant nodes exist -> compute available amount to consume for upgrade.
    // Per your flow: each descendant node contributes the ancestor's current level amount.
    // We'll treat available = requiredNodes * LEVEL_AMOUNT[currentLevel]
    const contributionPerNode = LEVEL_AMOUNT[currentLevel] || 0;
    const available = requiredNodes * contributionPerNode;

    console.log(`Available (using requiredNodes * levelAmount[currentLevel]) = ${available}`);
    console.log(`Upgrade cost for nextLevel = ${upgradeCost}`);

    // If available < upgradeCost, we can't upgrade (shouldn't normally happen if LEVEL_AMOUNT increases correctly)
    if (available < upgradeCost) {
      // credit available to wallet (partial income) and wait for more nodes to reach requiredNodes in future
      console.log(`Available < upgradeCost for pos=${ancestorPos}. Crediting available to wallet.`);
      await creditToWalletAndPlan(ancestor.userId, available, "binary_income", { fromPosition: ancestorPos, level: currentLevel });
      return;
    }

    // Perform upgrade: set currentLevel = nextLevel
    ancestor.currentLevel = nextLevel;
    // optionally track upgrade progress/completed
    if (nextLevel >= 10) ancestor.completed = true;
    await ancestor.save();

    // record meta
    await BinaryMeta.create({
      nodeId: ancestor._id,
      userId: ancestor.userId,
      event: "auto_upgrade",
      detail: {
        fromLevel: currentLevel,
        toLevel: nextLevel,
        consumed: upgradeCost,
        subtreeCount: gotNodes
      }
    });

    // leftover = available - upgradeCost (send to wallet)
    const leftover = Math.max(0, available - upgradeCost);
    if (leftover > 0) {
      await creditToWalletAndPlan(ancestor.userId, leftover, "binary_income", { fromPosition: ancestorPos, level: nextLevel });
      console.log(`Credited leftover $${leftover} to user ${ancestor.userId} after upgrade at pos ${ancestorPos}`);
    }

    // After upgrading this ancestor, check its parent recursively
    const parentPos = ancestorPos > 1 ? Math.floor(ancestorPos / 2) : null;
    if (parentPos && parentPos >= 1) {
      await processAncestor(parentPos);
    }

  } catch (err) {
    console.error("Ancestor error", err);
  }
}

/**
 * Main worker: listens to "binaryQueue" jobs.
 * job.data: { nodeId, position, userId, reachedLevel }
 */
const worker = new Worker("binaryQueue", async (job) => {
  const { nodeId, position, userId } = job.data;
  console.log("\n==============================================");
  console.log("🟦 NEW JOB RECEIVED");
  console.log("NodeId:", nodeId);
  console.log("Position:", position);
  console.log("User:", userId);
  console.log("Job id:", job.id);
  console.log("==============================================\n");

  // Start from parent and walk up to root (safely limited hops)
  let parentPos = Math.floor(position / 2);
  let hop = 0;
  const MAX_HOPS = 30;

  while (parentPos >= 1 && hop < MAX_HOPS) {
    try {
      await processAncestor(parentPos);
    } catch (err) {
      console.error("Error processing ancestor loop:", err);
    }
    parentPos = Math.floor(parentPos / 2);
    hop++;
  }

  console.log("===== JOB FINISHED =====\n");
  return { ok: true };
}, { connection: redis, concurrency: 1 });

worker.on("completed", (job) => {
  console.log("✔ JOB COMPLETED:", job.id);
});
worker.on("failed", (job, err) => {
  console.error("❌ JOB FAILED:", err?.message || err);
});

console.log("🚀 Worker Started Successfully");
