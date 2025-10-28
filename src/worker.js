// import { fileURLToPath } from "url";
// import { dirname, resolve } from "path";
// import dotenv from "dotenv";
// console.log('111111111111')
// // Get current directory (src/)
// const __filename = fileURLToPath(import.meta.url);
// const __dirname = dirname(__filename);

// // Load .env from backend root (one level above src)
// const envPath = resolve(__dirname, "../.env");
// console.log("📄 Loading .env from:", envPath);
// dotenv.config({ path: envPath });

// // Confirm env variables are available
// console.log("🔍 Environment check:");
// console.log("- MONGO_URI:", process.env.MONGO_URI ? "✅ Found" : "❌ Missing");
// console.log("- REDIS_URL:", process.env.REDIS_URL ? "✅ Found" : "❌ Missing");

// // ✅ Import worker *after* env loaded
// import "./workers/miningWorker.js";

// console.log("🚀 Mining worker started");
