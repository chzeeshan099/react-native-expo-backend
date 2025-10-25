import { Redis } from '@upstash/redis';

// ✅ Create Redis connection using Upstash REST API
const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

// ✅ Export ready-to-use client
export default redis;
