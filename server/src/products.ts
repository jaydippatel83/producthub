import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "./db.js";
import { importQueue } from "./queue.js";

export const productRouter = Router();
const upload = multer({ dest: process.env.UPLOAD_DIR || "./uploads" });
const uploadCsv = multer({ dest: process.env.UPLOAD_DIR || "./uploads" });

const body = z.object({
  name: z.string().min(1),
  price: z.coerce.number().nonnegative(),
  categoryId: z.string().uuid(),
});

productRouter.post("/", upload.single("image"), async (req, res) => {
  const { name, price, categoryId } = body.parse(req.body);
  const product = await prisma.product.create({
    data: { name, price, categoryId, image: req.file ? `/uploads/${req.file.filename}` : null },
  });
  res.status(201).json({ ...product, price: Number(product.price) });
});

productRouter.put("/:id", upload.single("image"), async (req, res) => {
  const productId = req.params.id;
  if (typeof productId !== "string") {
    res.status(400).json({ error: "Invalid product id" });
    return;
  }

  const { name, price, categoryId } = body.parse(req.body);
  const data: any = { name, price, categoryId };
  if (req.file) data.image = `/uploads/${req.file.filename}`;
  const product = await prisma.product.update({ where: { id: productId }, data });
  res.json({ ...product, price: Number(product.price) });
});

productRouter.delete("/:id", async (req, res) => {
  const productId = req.params.id;
  if (typeof productId !== "string") {
    res.status(400).json({ error: "Invalid product id" });
    return;
  }

  await prisma.product.delete({ where: { id: productId } });
  res.json({ ok: true });
});

productRouter.get("/", async (req, res) => {
  const page  = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(req.query.limit ?? "20"), 10)));
  const sort  = req.query.sort === "desc" ? "desc" : "asc";         // sort by price
  const search   = String(req.query.search ?? "").trim();           // product name
  const category = String(req.query.category ?? "").trim();         // category name

  const where: any = { AND: [] as any[] };
  if (search)   where.AND.push({ name: { contains: search, mode: "insensitive" } });
  if (category) where.AND.push({ category: { name: { contains: category, mode: "insensitive" } } });

  // One round trip for both rows and total count:
  const [items, total] = await prisma.$transaction([
    prisma.product.findMany({
      where,
      orderBy: { price: sort },
      skip: (page - 1) * limit,
      take: limit,
      include: { category: { select: { name: true } } },
    }),
    prisma.product.count({ where }),
  ]);

  const rows = items as Array<{ price: unknown; [key: string]: unknown }>;

  res.json({
    data: rows.map((p) => ({ ...p, price: Number(p.price) })),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit), sort },
  });
});

productRouter.post("/bulk", uploadCsv.single("file"), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "CSV file required" });
  // Do NOT parse here. Hand the file path to a background job and return immediately.
  const job = await importQueue.add("import", { filePath: req.file.path });
  res.status(202).json({ jobId: job.id, status: "queued" });   // 202 Accepted
});

// Frontend polls this for progress.
productRouter.get("/bulk/:jobId/status", async (req, res) => {
  const job = await importQueue.getJob(req.params.jobId);
  if (!job) return res.status(404).json({ error: "Job not found" });
  res.json({
    id: job.id,
    state: await job.getState(),         // waiting | active | completed | failed
    progress: job.progress,              // 0–100
    result: job.returnvalue,             // { inserted, failed } when done
    failedReason: job.failedReason,
  });
});