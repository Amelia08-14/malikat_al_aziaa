// Schémas de validation partagés (zod).
import { z } from "zod";

// Téléphone émirien : accepte 05x…, 5x…, 9715x…, +9715x… → renvoie +9715XXXXXXXX
export function normalizeUaePhone(raw: string): string | null {
  const digits = raw.replace(/[^\d]/g, "");
  let local = digits;
  if (local.startsWith("00971")) local = local.slice(5);
  else if (local.startsWith("971")) local = local.slice(3);
  if (local.startsWith("0")) local = local.slice(1);
  return /^5\d{8}$/.test(local) ? `+971${local}` : null;
}

export const uaePhone = z
  .string()
  .transform((v, ctx) => {
    const p = normalizeUaePhone(v);
    if (!p) {
      ctx.addIssue({ code: "custom", message: "PHONE" });
      return z.NEVER;
    }
    return p;
  });

export const email = z.string().trim().toLowerCase().email().max(190);
export const password = z.string().min(8).max(200);
export const locale = z.enum(["ar", "en"]).default("ar");
export const optText = (max = 190) => z.string().trim().max(max).optional().nullable().transform((v) => v || null);

export const cartItems = z
  .array(z.object({ variantId: z.number().int().positive(), quantity: z.number().int().min(1).max(20) }))
  .max(50);
