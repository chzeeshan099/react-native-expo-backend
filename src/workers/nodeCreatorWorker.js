// nodeCreatorWorker.js
import pkg from "bullmq";
const { Worker } = pkg;
import redis from "../queues/redis.js";
import BinaryUser from "../modules/binary/model.js";
import BinaryMeta from "../modules/model/binaryMeta.js";
import Counter from "../modules/model/counter.js";
import mongoose from "mongoose";
import  nodeCreationQueue  from "../queues/nodeCreationQueue.js";
import  upgradeQueue  from "../queues/upgradeQueue.js";
import { binaryPlanNames , BINARY_REQUIRED_MEMBERS , BINARY_LEVEL_AMOUNT } from "../config/BinaryPlansName.js";

function toObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id)
    ? new mongoose.Types.ObjectId(id)
    : id;
}
// count every node how much  earn maximum income 
export function calculateMaxIncome() {
  let total = 0;
  for (let lvl = 1; lvl <= 10; lvl++) {
    const required = BINARY_REQUIRED_MEMBERS[lvl] || 0;
    const amount = BINARY_LEVEL_AMOUNT[lvl] || 0;
    total += required * amount;
  }
  return total;
}
// -------------------------------------------
// NEW OPTIMIZED FUNCTION — Bulk update ancestors
// -------------------------------------------
async function updateAncestorsBelowCount(position) {
  let parentPos = Math.floor(position / 2);
  const bulkOps = [];

  while (parentPos >= 1) {
    bulkOps.push({
      updateOne: {
        filter: { position: parentPos },
        update: { $inc: { belowTotalNodes: 1 } }
      }
    });
    parentPos = Math.floor(parentPos / 2);
  }

  if (bulkOps.length > 0) {
    await BinaryUser.bulkWrite(bulkOps);
  }
}



const nodeCreatorWorker = new Worker(
  "nodeCreationQueue",
  async (job) => {
    if (job.name !== "createNodes") return;

    const { userId, userPlanId, nodeCount, planLevel } = job.data;
    console.log(
      `nodeCreatorWorker: createNodes job received for user=${userId}, count=${nodeCount}`
    );
   

    // 1) allocate positions atomically
    const counterDoc = await Counter.findOneAndUpdate(
      { name: "binaryPosition" },
      { $inc: { seq: nodeCount } },
      { new: true, upsert: true }
    );

    const end = counterDoc.seq;
    const start = end - nodeCount + 1;
    // Step 2 — Prepare bulk insert
    const nodesBulk = [];
    const metasBulk = [];
    const upgradeJobs = [];

    for (let pos = start; pos <= end; pos++) {
      const parentPos = pos > 1 ? Math.floor(pos / 2) : null;
      // Generate unique base36 nodeId (max 10 chars)
      function generateNodeId(position) {
        let id =position.toString(36).toUpperCase(); // base36 convert
         // Replace confusing letter O with X
        //  id = id.replace(/O/g, "X");
        return id.slice(0, 10); // ensure max length 10
       }

      nodesBulk.push({
        userId: toObjectId(userId),
        planId: toObjectId(userPlanId),
        planLevel,
        base36NodeId: generateNodeId(pos),     // ✅ <-- NEW UNIQUE BASE36 ID
        packageAmount: 5,
        position: pos,
        parentPosition: parentPos,
        hasPaid: true,
        currentLevel: 1,
        planName: binaryPlanNames[0],
        maxIncome: calculateMaxIncome(),
        earnedIncome: 0,
        belowTotalNodes: 0,        
        levelCounts: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      });
    }

     // Step 3 — Insert nodes
    const createdNodes = await BinaryUser.insertMany(nodesBulk, {
      ordered: true,
    });

    // 4) For each node → update ancestors & prepare meta logs and upgrade jobs
    for (const n of createdNodes) {
      // META LOG
      metasBulk.push({
        nodeId: n._id,
        userId: toObjectId(userId),
        event: "node_created",
        detail: { position: n.position, planLevel },
        createdAt: new Date(),
      });

      // UPGRADE JOB GENERATION
      upgradeJobs.push({
        name: "binary-join",
        data: {
          nodeId: n._id.toString(),
          position: n.position,
          userId: userId.toString(),
          reachedLevel: 1,
        },
      });

      // 🔥 Update parent → grandparent → ... → root
      await updateAncestorsBelowCount(n.position);
    }
    if (metasBulk.length) await BinaryMeta.insertMany(metasBulk);
    if (upgradeJobs.length) await upgradeQueue.addBulk(upgradeJobs);

    console.log(
      `nodeCreatorWorker: created ${createdNodes.length} nodes and enqueued ${upgradeJobs.length} binary-join jobs.`
    );
    return { created: createdNodes.length };
  },
  { connection: redis, concurrency: 20 }
);

nodeCreatorWorker.on("completed", (job) =>
  console.log("nodeCreatorWorker completed job:", job.id)
);
nodeCreatorWorker.on("failed", (job, err) =>
  console.error("nodeCreatorWorker failed:", err)
);

export default nodeCreatorWorker;
