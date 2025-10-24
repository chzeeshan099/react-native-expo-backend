import { Worker } from "bullmq";
import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import mongoose from "mongoose";
import User from "../modules/auth/users/model.js";
import connectDB from "../config/db.js";

// Load environment variables
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, "../../.env") });

// Connect to MongoDB
await connectDB();

// Import redis after environment variables are loaded
import redis from "../config/redis.js";

const workerOptions = {
  connection: redis,
  concurrency: 1,
  limiter: {
    max: 1,
    duration: 1000,
  },
};

const miningWorker = new Worker(
  "miningQueue",
  async (job) => {
    try {
      console.log("🔄 Processing mining job:", job.id, job.name);
      console.log("📦 Job data:", job.data);

      if (job.name === "autoInactiveUser") {
        const { userId } = job.data;
        console.log(`🕒 Setting user ${userId} to inactive...`);

        const user = await User.findById(userId);
        if (!user) {
          throw new Error(`User not found with ID: ${userId}`);
        }
        console.log("Found user:", user.walletAddress);

        const updatedUser = await User.findByIdAndUpdate(
          userId,
          { status: "inactive" },
          { new: true }
        );
        console.log(
          `✅ User ${updatedUser.walletAddress} is now ${updatedUser.status}`
        );

        return { success: true, userId, status: "inactive" };
      }
    } catch (error) {
      console.error("❌ Job processing error:", error);
      throw error; // Rethrow to trigger the failed event
    }
  },
  workerOptions
);

miningWorker.on("completed", (job) => {
  console.log(`🎉 Job ${job.name} completed`);
});

miningWorker.on("failed", (job, err) => {
  console.error(`💥 Job ${job.name} failed:`, err);
});

export default miningWorker;
