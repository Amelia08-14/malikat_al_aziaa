// Mots de passe (scrypt) et sessions signées (HMAC) dans des cookies httpOnly.
// Deux sessions séparées : back-office (maa_admin) et clientes (maa_customer).
import { scrypt, randomBytes, timingSafeEqual, createHmac, createHash } from "node:crypto";
import { promisify } from "node:util";
import type { Request, Response, NextFunction } from "express";
import { env } from "../env.js";
import { HttpError } from "./http.js";

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const hash = await scryptAsync(password, salt, 64);
  return `scrypt$${salt.toString("base64")}$${hash.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  if (!stored) return false;
  const [algo, saltB64, hashB64] = stored.split("$");
  if (algo !== "scrypt" || !saltB64 || !hashB64) return false;
  const expected = Buffer.from(hashB64, "base64");
  const actual = await scryptAsync(password, Buffer.from(saltB64, "base64"), expected.length);
  return timingSafeEqual(expected, actual);
}

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const randomToken = () => randomBytes(32).toString("base64url");

// ─── Jetons de session ──────────────────────────────────────────────────────

type Kind = "admin" | "customer";
interface Payload { kind: Kind; id: number; exp: number }

const sign = (data: string) => createHmac("sha256", env.SESSION_SECRET).update(data).digest("base64url");

function createToken(kind: Kind, id: number, days: number): string {
  const payload: Payload = { kind, id, exp: Date.now() + days * 86_400_000 };
  const data = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${data}.${sign(data)}`;
}

function readToken(token: string | undefined, kind: Kind): number | null {
  if (!token) return null;
  const [data, sig] = token.split(".");
  if (!data || !sig) return null;
  const expected = Buffer.from(sign(data));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(data, "base64url").toString()) as Payload;
    return p.kind === kind && p.exp > Date.now() ? p.id : null;
  } catch {
    return null;
  }
}

const COOKIE = { admin: "maa_admin", customer: "maa_customer" } as const;
const DAYS = { admin: 7, customer: 60 } as const;

export function setSession(res: Response, kind: Kind, id: number) {
  res.cookie(COOKIE[kind], createToken(kind, id, DAYS[kind]), {
    httpOnly: true,
    sameSite: "lax",
    secure: env.isProd,
    maxAge: DAYS[kind] * 86_400_000,
    path: "/",
  });
}

export function clearSession(res: Response, kind: Kind) {
  res.clearCookie(COOKIE[kind], { path: "/" });
}

// ─── Middlewares ────────────────────────────────────────────────────────────

declare module "express-serve-static-core" {
  interface Request {
    adminId?: number;
    customerId?: number;
  }
}

export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  const id = readToken(req.cookies?.[COOKIE.admin], "admin");
  if (!id) throw new HttpError(401, "Not signed in");
  req.adminId = id;
  next();
}

export function optionalCustomer(req: Request, _res: Response, next: NextFunction) {
  const id = readToken(req.cookies?.[COOKIE.customer], "customer");
  if (id) req.customerId = id;
  next();
}

export function requireCustomer(req: Request, _res: Response, next: NextFunction) {
  const id = readToken(req.cookies?.[COOKIE.customer], "customer");
  if (!id) throw new HttpError(401, "Not signed in");
  req.customerId = id;
  next();
}
