import * as dotenv from "dotenv";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load environment variables from the root directory
console.log("📂 Current directory:", __dirname);
const envPath = join(__dirname, ".env");
console.log("📄 Loading environment variables from:", envPath);

// Load environment variables
const result = dotenv.config({ path: envPath });

if (result.error) {
  console.error("❌ Error loading .env file:", result.error);
  process.exit(1);
}

// Debug environment variables
console.log("🔍 Environment check:");
console.log(
  "- REDIS_URL:",
  process.env.REDIS_URL ? "✅ Found" : "❌ Not found"
);
console.log("- Available env vars:", Object.keys(process.env).length);

// Import worker after environment variables are loaded
import "./src/workers/miningWorker.js";

console.log("🚀 Mining worker started");
