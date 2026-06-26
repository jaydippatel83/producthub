import { Router } from "express";
import { z } from "zod";
import { prisma } from "./db.js";

export const categoryRouter = Router();
const body = z.object({ name: z.string().min(1) });

categoryRouter.get("/", async (_req, res) => {
  res.json(await prisma.category.findMany({ orderBy: { name: "asc" } }));
});

categoryRouter.post("/", async (req, res) => {
  const { name } = body.parse(req.body);
  res.status(201).json(await prisma.category.create({ data: { name } }));
});

categoryRouter.put("/:id", async (req, res) => {
  const { name } = body.parse(req.body);
  res.json(await prisma.category.update({ where: { id: req.params.id }, data: { name } }));
});

categoryRouter.delete("/:id", async (req, res) => {
  await prisma.category.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});