import { Queue } from "bullmq";
import { redis } from "./redis.js";
export const importQueue = new Queue("product-import", { connection: redis as any });