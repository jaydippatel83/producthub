import { Router } from "express";
import type { Request, Response, NextFunction } from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "./db.js";

export const authRouter = Router();
const creds = z.object({ email: z.string().email(), password: z.string().min(8) });

authRouter.post("/register", async (req, res) => {
  const { email, password } = creds.parse(req.body);
  if (await prisma.user.findUnique({ where: { email } }))
    return res.status(409).json({ error: "Email already registered" });
  const hash = await bcrypt.hash(password, 12);          // encrypt password
  const user = await prisma.user.create({ data: { email, password: hash } });
  res.status(201).json({ id: user.id, email: user.email });
});

authRouter.post("/login", async (req, res) => {
  const { email, password } = creds.parse(req.body);
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.password)))
    return res.status(401).json({ error: "Invalid credentials" });
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET!, { expiresIn: "1d" });
  res.json({ token, user: { id: user.id, email: user.email } });
});

export interface AuthedRequest extends Request { userId?: string; }
export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const h = req.headers.authorization;
  if (!h?.startsWith("Bearer ")) return res.status(401).json({ error: "Missing token" });
  try {
    const { sub } = jwt.verify(h.slice(7), process.env.JWT_SECRET!) as { sub: string };
    req.userId = sub;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
}