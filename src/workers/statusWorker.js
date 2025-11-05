// src/workers/statusWorker.js
import pkg from "bullmq";
const { Worker } = pkg;

import redis from "../queues/redis.js";
import connectDB from "../config/db.js";
import User from "../modules/auth/users/model.js";
import Wallet from "../modules/wallet/model.js";

await connectDB();

const QUEUE_NAME = "status-update-queue";
const BATCH_SIZE = 10000; // Users per iteration
const CHUNK_WRITE = 500;  // Bulk ops per write

const statusWorker = new Worker(
  QUEUE_NAME,
  async (job) => {
    console.log(`🌙 Running job: ${job.name}`);

    if (job.name !== "daily-reset") return;

    let lastId = null;
    let processed = 0;

    while (true) {
      // Get next user batch
      const query = lastId ? { _id: { $gt: lastId } } : {};
      const users = await User.find(query)
        .sort({ _id: 1 })
        .limit(BATCH_SIZE)
        .select("_id status wallet")
        .lean();

      if (!users.length) break;
      lastId = users[users.length - 1]._id;
      processed += users.length;

      const walletIds = users.map((u) => u.wallet).filter(Boolean);
      const wallets = await Wallet.find({ _id: { $in: walletIds } })
        .select("_id balance todayMiningCommissionEarning yesterdayMiningCommissionLoss yesterdayMiningCommissionEarning")
        .lean();

      const walletMap = new Map(wallets.map((w) => [String(w._id), w]));

      const walletOps = [];
      const userOps = [];

      for (const u of users) {
        const w = walletMap.get(String(u.wallet));
        if (!w) continue;

        // const commission =
        //   (w.todayMiningCommissionEarning || 0) + (w.yesterdayMiningCommissionEarning || 0);

        const commission = w.todayMiningCommissionEarning || 0;

        if (u.status === "active") {
          walletOps.push({
            updateOne: {
              filter: { _id: w._id },
              update: {
                $inc: { balance: commission },
                $set: {
                  todayMiningCommissionEarning: 0,
                  yesterdayMiningCommissionEarning: 0,
                  yesterdayMiningCommissionLoss: 0,
                },
              },
            },
          });

          userOps.push({
            updateOne: {
              filter: { _id: u._id },
              update: { $set: { status: "inactive" } },
            },
          });
        } else {
          walletOps.push({
            updateOne: {
              filter: { _id: w._id },
              update: {
                $set: {
                  todayMiningCommissionEarning: 0,
                  yesterdayMiningCommissionEarning: 0,
                  yesterdayMiningCommissionLoss:commission,
                },
              },
            },
          });
        }
      }

      // Chunked bulk writes
      const runBulk = async (ops, Model) => {
        for (let i = 0; i < ops.length; i += CHUNK_WRITE) {
          const slice = ops.slice(i, i + CHUNK_WRITE);
          if (slice.length) await Model.bulkWrite(slice, { ordered: false });
        }
      };

      await Promise.all([
        runBulk(walletOps, Wallet),
        runBulk(userOps, User),
      ]);

      console.log(`✅ Processed batch of ${users.length} users (total: ${processed})`);
    }

    console.log(`🎉 Daily Reset Completed — Total Users: ${processed}`);
  },
  { connection: redis }
);

statusWorker.on("completed", (job) =>
  console.log(`🎯 Job completed: ${job.name}`)
);
statusWorker.on("failed", (job, err) =>
  console.error(`❌ Job failed: ${job.name}`, err)
);

console.log("🚀 Status Worker Running (cursor + bulkWrite)");
export default statusWorker;
