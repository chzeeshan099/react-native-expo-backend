import * as dotenv from "dotenv";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ✅ Load .env only if running locally (not on Render)
if (!process.env.RENDER) {
  const envPath = join(__dirname, ".env");
  console.log("📄 Loading local .env file from:", envPath);
  dotenv.config({ path: envPath });
} else {
  console.log("🌐 Running on Render — using environment variables from dashboard");
}

// Debug environment variables
console.log("🔍 Environment check:");
console.log("- REDIS_URL:", process.env.UPSTASH_REDIS_REST_URL ? "✅ Found" : "❌ Not found");
console.log("- MONGO_URI:", process.env.MONGO_URI ? "✅ Found" : "❌ Not found");
console.log("- Available env vars:", Object.keys(process.env).length);

// Import worker after environment variables are loaded
import "./src/workers/miningWorker.js";

console.log("🚀 Mining worker started");
