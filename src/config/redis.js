import { Redis } from "ioredis";
import { config } from "dotenv";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables
const envPath = join(__dirname, "../..", ".env");
console.log("📄 Attempting to load .env from:", envPath);
config({ path: envPath });

console.log("🔄 Loading Redis configuration...");
console.log("Environment Variables Available:", Object.keys(process.env));
console.log("REDIS_URL:", process.env.REDIS_URL);

if (!process.env.REDIS_URL) {
  console.error("❌ REDIS_URL environment variable is not set!");
  process.exit(1);
}

console.log("🔄 Connecting to Redis at:", process.env.REDIS_URL);

const redis = new Redis(process.env.REDIS_URL, {
  maxRetriesPerRequest: null, // Required for BullMQ
  enableReadyCheck: true,
  tls: {
    rejectUnauthorized: false,
  },
  retryStrategy: (times) => {
    const delay = Math.min(times * 50, 2000);
    return delay;
  },
});

redis.on("connect", () => console.log("✅ Connected to Redis"));
redis.on("error", (err) => console.error("❌ Redis Error:", err));

// Test Redis connection
redis
  .ping()
  .then(() => {
    console.log("🚀 Redis connection verified via PING");
  })
  .catch((err) => {
    console.error("❌ Redis PING failed:", err);
  });

export default redis;
