import { Queue } from 'bullmq';
import { Redis } from 'ioredis';

// Redis connection
export const connection = new Redis({
  host: process.env.REDIS_HOST || '127.0.0.1',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
});

// Queue setup
export const miningQueue = new Queue('miningQueue', { connection });

console.log('✅ Connected to Redis successfully!');
