import dotenv from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";
import { Redis } from "ioredis";

// Load .env file
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: resolve(__dirname, "../../.env") });

// Get Redis URL
const redisUrl = process.env.REDIS_URL ;
// const redisUrl = process.env.REDIS_URL || "redis://127.0.0.1:6379";

if (!redisUrl) {
  console.error("❌ Missing REDIS_URL in .env");
  process.exit(1);
}

console.log("🔗 Connecting to Redis:", redisUrl);
// ✅ Upstash support (TLS for rediss://)
   const isUpstash = redisUrl.startsWith("rediss://");
// 🟢 FIX: Add `maxRetriesPerRequest: null`

const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: null, // REQUIRED for BullMQ
  enableReadyCheck: false,
  tls: isUpstash ? {} : undefined, // 👈 Enable TLS only if Upstash
});

redis.on("connect", () => console.log("✅ Connected to Redis"));
redis.on("error", (err) => console.error("❌ Redis connection error:", err));

export default redis;














// import IORedis from "ioredis";

// const redis = new IORedis(process.env.REDIS_URL, {
//   tls: {}, // required for `rediss://` (secure connection)
// });

// redis.on("connect", () => console.log("✅ Connected to Upstash Redis via TCP"));
// redis.on("error", (err) => console.error("❌ Redis connection error:", err));

// export default redis;
