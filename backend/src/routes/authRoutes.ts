import bcrypt from "bcryptjs";
import { Router } from "express";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { env } from "../config/env.js";
import { getDb } from "../db/database.js";
import {
  requireAuth,
  signAccessToken,
  signRefreshToken,
  type AuthenticatedRequest,
  type JwtUserPayload,
  type UserRole,
} from "../middleware/auth.js";

const router = Router();

interface UserRow {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  password_hash: string;
  role: UserRole;
  is_active: number;
}

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

router.post("/login", (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ detail: "Username and password are required." });
    return;
  }

  const db = getDb();
  const user = db
    .prepare("SELECT * FROM users WHERE username = ? AND is_active = 1")
    .get(parsed.data.username) as unknown as UserRow | undefined;

  if (!user || !bcrypt.compareSync(parsed.data.password, user.password_hash)) {
    res.status(401).json({ detail: "Invalid username or password." });
    return;
  }

  const access = signAccessToken(user);
  const refresh = signRefreshToken(user);

  res.json({
    access,
    refresh,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      first_name: user.first_name,
      last_name: user.last_name,
      role: user.role,
      is_active: Boolean(user.is_active),
    },
  });
});

router.post("/refresh", (req, res) => {
  const refresh = typeof req.body?.refresh === "string" ? req.body.refresh : "";
  if (!refresh) {
    res.status(400).json({ detail: "Refresh token is required." });
    return;
  }

  try {
    const decoded = jwt.verify(refresh, env.jwtSecret) as JwtUserPayload;
    if (decoded.tokenType !== "refresh") {
      res.status(401).json({ detail: "Invalid refresh token." });
      return;
    }
    const access = signAccessToken({
      id: decoded.userId,
      username: decoded.username,
      role: decoded.role,
    });
    res.json({ access });
  } catch {
    res.status(401).json({ detail: "Invalid or expired refresh token." });
  }
});

router.get("/me", requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const user = db
    .prepare("SELECT id, username, email, first_name, last_name, role, is_active FROM users WHERE id = ?")
    .get(req.user!.userId) as unknown as Omit<UserRow, "password_hash"> | undefined;

  if (!user) {
    res.status(404).json({ detail: "User not found." });
    return;
  }
  res.json({ ...user, is_active: Boolean(user.is_active) });
});

export const authRoutes = router;
