import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export type UserRole = "admin" | "dispatcher" | "driver";

export interface JwtUserPayload {
  userId: number;
  username: string;
  role: UserRole;
  tokenType: "access" | "refresh";
}

export interface AuthenticatedRequest extends Request {
  user?: JwtUserPayload;
}

export function signAccessToken(user: { id: number; username: string; role: UserRole }): string {
  return jwt.sign(
    { userId: user.id, username: user.username, role: user.role, tokenType: "access" },
    env.jwtSecret,
    { expiresIn: "1h" }
  );
}

export function signRefreshToken(user: { id: number; username: string; role: UserRole }): string {
  return jwt.sign(
    { userId: user.id, username: user.username, role: user.role, tokenType: "refresh" },
    env.jwtSecret,
    { expiresIn: "7d" }
  );
}

export function hashDeviceKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey.trim(), "utf8").digest("hex");
}

export function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ detail: "Authentication credentials were not provided." });
    return;
  }
  const token = header.slice(7).trim();
  try {
    const decoded = jwt.verify(token, env.jwtSecret) as JwtUserPayload;
    if (decoded.tokenType !== "access") {
      res.status(401).json({ detail: "Invalid token type." });
      return;
    }
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ detail: "Invalid or expired token." });
  }
}

export function requireAdminOrDispatcher(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ detail: "Authentication required." });
    return;
  }
  if (req.user.role !== "admin" && req.user.role !== "dispatcher") {
    res.status(403).json({ detail: "You do not have permission to perform this action." });
    return;
  }
  next();
}
