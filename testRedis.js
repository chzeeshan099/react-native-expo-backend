import redis from "./src/config/redis.js";

(async () => {
  try {
    await redis.set("hello", "world");
    const val = await redis.get("hello");
    console.log("✅ Redis Test OK:", val);
  } catch (err) {
    console.error("❌ Test failed:", err);
  } finally {
    redis.disconnect();
  }
})();
