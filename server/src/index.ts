import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import path from "path";
import { authRouter, requireAuth } from "./auth.js";
import { categoryRouter } from "./categories.js";
import { productRouter } from "./products.js";

const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN, credentials: true }));
app.use(express.json());
app.use("/uploads", express.static(path.resolve(process.env.UPLOAD_DIR || "./uploads")));

app.get("/healthz", (_req, res) => res.json({ ok: true }));
app.use("/api/auth", authRouter);
app.use("/api/categories", requireAuth, categoryRouter);
app.use("/api/products", requireAuth, productRouter);

app.use((err: any, _req: any, res: any, _next: any) => {
  if (err?.name === "ZodError") return res.status(400).json({ error: err.errors });
  console.error(err);
  res.status(500).json({ error: "Internal error" });
});

app.listen(process.env.PORT, () => console.log(`✓ API on :${process.env.PORT}`));