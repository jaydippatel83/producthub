import "dotenv/config";
import { Worker } from "bullmq";
import { createReadStream } from "fs";
import { parse } from "csv-parse";
import { prisma } from "./db.js";
import { redis } from "./redis.js";

const BATCH = 1000;

new Worker(
  "product-import",
  async (job) => {
    const { filePath } = job.data as { filePath: string };
    const categoryCache = new Map<string, string>(); // name -> id
    let buffer: { name: string; price: number; categoryId: string }[] = [];
    let inserted = 0, failed = 0, seen = 0;

    async function resolveCategory(name: string): Promise<string> {
      const key = name.trim().toLowerCase();
      if (categoryCache.has(key)) return categoryCache.get(key)!;
      const cat = await prisma.category.upsert({
        where: { name }, update: {}, create: { name },
      });
      categoryCache.set(key, cat.id);
      return cat.id;
    }

    async function flush() {
      if (!buffer.length) return;
      const res = await prisma.product.createMany({ data: buffer, skipDuplicates: true });
      inserted += res.count;
      buffer = [];
    }

    const parser = createReadStream(filePath).pipe(
      parse({ columns: true, trim: true, skip_empty_lines: true })
    );

    for await (const row of parser) {
      seen++;
      try {
        const price = Number(row.price);
        if (!row.name || Number.isNaN(price) || !row.category) { failed++; continue; }
        const categoryId = await resolveCategory(row.category);
        buffer.push({ name: row.name, price, categoryId });
        if (buffer.length >= BATCH) {
          await flush();
          await job.updateProgress(Math.min(99, Math.round((seen / (seen + 1)) * 100)));
        }
      } catch { failed++; }
    }
    await flush();
    await job.updateProgress(100);
    return { inserted, failed, seen };
  },
  { connection: redis as any, concurrency: 2 }
);

console.log("✓ Import worker running");