import { Queue } from "bullmq";
import redis from "../config/redis.js";

export const miningReferralQueue = new Queue("miningReferralBonusQueue", {
    connection: redis,
});
