// Erreurs HTTP et gestionnaire d'erreurs commun.
import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";

export class HttpError extends Error {
  constructor(public status: number, message: string, public code?: string) {
    super(message);
  }
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: "Invalid data", code: "VALIDATION", issues: err.issues });
    return;
  }
  // Prisma : contrainte d'unicité (ex. code promo ou SKU déjà utilisé)
  if (typeof err === "object" && err && "code" in err && (err as { code: string }).code === "P2002") {
    res.status(409).json({ error: "Already exists", code: "DUPLICATE" });
    return;
  }
  if (typeof err === "object" && err && "code" in err && (err as { code: string }).code === "P2025") {
    res.status(404).json({ error: "Not found", code: "NOT_FOUND" });
    return;
  }
  console.error(err);
  res.status(500).json({ error: "Server error" });
}

export const intParam = (value: string | string[] | undefined): number => {
  const n = Number(Array.isArray(value) ? value[0] : value);
  if (!Number.isInteger(n) || n <= 0) throw new HttpError(400, "Invalid id");
  return n;
};
