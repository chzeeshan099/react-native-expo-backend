import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { Redis  } from "ioredis";

// Load .env file
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: resolve(__dirname, "../../.env") });

// Get Redis URL
const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";

if (!redisUrl) {
  console.error("❌ Missing REDIS_URL in .env");
  process.exit(1);
}

console.log("🔗 Connecting to Redis:", redisUrl);
// ✅ Upstash support (TLS for rediss://)
   const isUpstash = redisUrl.startsWith("rediss://");
// 🟢 FIX: Add `maxRetriesPerRequest: null`

// ✅ Safe and auto-reconnecting Redis instance
const redis = new Redis(redisUrl, {
  connectTimeout: 10000, // wait up to 10 seconds
  maxRetriesPerRequest: null, // required for BullMQ
  enableReadyCheck: false,
  tls: isUpstash ? {} : undefined,
  retryStrategy: (times) => {
    const delay = Math.min(times * 200, 2000);
    console.log(`🔄 Redis reconnect attempt #${times}, retrying in ${delay}ms`);
    return delay;
  },
});

// Event listeners for better visibility
redis.on("connect", () => console.log("✅ Connected to Redis"));
redis.on("ready", () => console.log("🚀 Redis connection ready"));
redis.on("error", (err) => console.error("❌ Redis error:", err.message));
redis.on("end", () => console.warn("⚠️ Redis connection closed"));

export default redis;














// import IORedis from "ioredis";

// const redis = new IORedis(process.env.REDIS_URL, {
//   tls: {}, // required for `rediss://` (secure connection)
// });

// redis.on("connect", () => console.log("✅ Connected to Upstash Redis via TCP"));
// redis.on("error", (err) => console.error("❌ Redis connection error:", err));

// export default redis;
