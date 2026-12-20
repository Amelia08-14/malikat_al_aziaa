// Calcul du panier, création de commande et changements d'état qui touchent
// au stock. Tous les prix sont TTC (TVA 5 % incluse).
import { randomUUID } from "node:crypto";
import { prisma } from "../db.js";
import { HttpError } from "./http.js";
import { imageUrls } from "./catalog.js";
import type { Prisma } from "../generated/prisma/client.js";

export const VAT_RATE = 0.05;
const round = (n: number) => Math.round(n * 100) / 100;

export interface CartLineInput { variantId: number; quantity: number }

export interface QuoteInput {
  items: CartLineInput[];
  shippingZoneId?: number | null;
  promoCode?: string | null;
}

export async function quoteCart(input: QuoteInput) {
  const ids = [...new Set(input.items.map((i) => i.variantId))];
  const variants = await prisma.productVariant.findMany({
    where: { id: { in: ids } },
    include: { product: { include: { images: { orderBy: { sortOrder: "asc" }, take: 1 } } } },
  });

  const lines = [];
  const problems: Array<{ variantId: number; code: "UNAVAILABLE" | "STOCK"; available: number }> = [];

  for (const item of input.items) {
    const v = variants.find((x) => x.id === item.variantId);
    if (!v || !v.isActive || v.product.status !== "ACTIVE") {
      problems.push({ variantId: item.variantId, code: "UNAVAILABLE", available: 0 });
      continue;
    }
    if (v.stock < item.quantity) problems.push({ variantId: v.id, code: "STOCK", available: v.stock });
    const unitPrice = Number(v.product.price);
    const img = v.product.images[0];
    lines.push({
      variantId: v.id,
      productId: v.productId,
      slug: v.product.slug,
      code: v.product.code,
      nameAr: v.product.nameAr,
      nameEn: v.product.nameEn,
      size: v.size,
      label: v.label,
      sizeNumber: v.sizeNumber,
      sku: v.sku,
      image: img ? imageUrls(img.path).sm : null,
      unitPrice,
      quantity: item.quantity,
      stock: v.stock,
      lineTotal: round(unitPrice * item.quantity),
    });
  }

  const subtotal = round(lines.reduce((s, l) => s + l.lineTotal, 0));

  // Code promo
  let discount = 0;
  let promo: { id: number; code: string } | null = null;
  let promoError: string | null = null;
  if (input.promoCode) {
    const code = input.promoCode.trim().toUpperCase();
    const p = await prisma.promoCode.findUnique({ where: { code } });
    const now = new Date();
    if (!p || !p.isActive) promoError = "INVALID";
    else if (p.startsAt && p.startsAt > now) promoError = "NOT_STARTED";
    else if (p.endsAt && p.endsAt < now) promoError = "EXPIRED";
    else if (p.maxUses != null && p.usedCount >= p.maxUses) promoError = "USED_UP";
    else if (p.minSubtotal != null && subtotal < Number(p.minSubtotal)) promoError = "MIN_SUBTOTAL";
    else {
      discount = p.type === "PERCENT" ? round((subtotal * Number(p.value)) / 100) : Math.min(Number(p.value), subtotal);
      promo = { id: p.id, code: p.code };
    }
  }

  // Livraison
  let shippingFee = 0;
  let zone: { id: number; code: string; nameAr: string; nameEn: string } | null = null;
  if (input.shippingZoneId) {
    const z = await prisma.shippingZone.findUnique({ where: { id: input.shippingZoneId } });
    if (!z || !z.isActive) throw new HttpError(400, "Invalid shipping zone", "ZONE");
    zone = { id: z.id, code: z.code, nameAr: z.nameAr, nameEn: z.nameEn };
    const afterDiscount = subtotal - discount;
    shippingFee = z.freeAbove != null && afterDiscount >= Number(z.freeAbove) ? 0 : Number(z.fee);
  }

  const total = round(Math.max(0, subtotal - discount) + shippingFee);
  const vatAmount = round(total - total / (1 + VAT_RATE));

  return { lines, problems, subtotal, discount, promo, promoError, shippingFee, zone, total, vatAmount, currency: "AED" };
}

export interface CheckoutInput extends QuoteInput {
  shippingZoneId: number;
  email: string;
  phone: string;
  fullName: string;
  area: string;
  street?: string | null;
  building?: string | null;
  apartment?: string | null;
  landmark?: string | null;
  customerNote?: string | null;
  locale: string;
  customerId?: number | null;
}

export async function createOrder(input: CheckoutInput) {
  const q = await quoteCart(input);
  if (!q.lines.length) throw new HttpError(400, "Cart is empty", "EMPTY");
  if (q.problems.length) throw new HttpError(409, "Some items are unavailable", "STOCK");
  if (input.promoCode && q.promoError) throw new HttpError(400, "Invalid promo code", `PROMO_${q.promoError}`);

  const order = await prisma.order.create({
    data: {
      number: `TMP-${randomUUID()}`,
      locale: input.locale,
      customerId: input.customerId ?? null,
      email: input.email.toLowerCase(),
      phone: input.phone,
      fullName: input.fullName,
      shippingZoneId: q.zone!.id,
      emirate: input.locale === "ar" ? q.zone!.nameAr : q.zone!.nameEn,
      area: input.area,
      street: input.street,
      building: input.building,
      apartment: input.apartment,
      landmark: input.landmark,
      customerNote: input.customerNote,
      subtotal: q.subtotal,
      discount: q.discount,
      shippingFee: q.shippingFee,
      total: q.total,
      vatAmount: q.vatAmount,
      promoCodeId: q.promo?.id ?? null,
      items: {
        create: q.lines.map((l) => ({
          variantId: l.variantId,
          productCode: l.code,
          nameAr: l.nameAr,
          nameEn: l.nameEn,
          size: l.label ?? l.size,
          sku: l.sku,
          unitPrice: l.unitPrice,
          quantity: l.quantity,
          lineTotal: l.lineTotal,
        })),
      },
    },
  });

  const number = `MAA-${new Date().getFullYear()}-${String(order.id).padStart(5, "0")}`;
  return prisma.order.update({ where: { id: order.id }, data: { number }, include: { items: true } });
}

// Paiement confirmé : commande payée, stock décrémenté, code promo compté.
export async function markOrderPaid(orderId: number, payment: Prisma.PaymentUpdateInput & { id: number }) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
    const { id: paymentId, ...paymentData } = payment;
    await tx.payment.update({ where: { id: paymentId }, data: { ...paymentData, status: "SUCCEEDED" } });
    if (order.status !== "NEW") return order; // déjà traitée (webhook reçu deux fois)
    for (const item of order.items) {
      if (item.variantId) {
        await tx.productVariant.update({ where: { id: item.variantId }, data: { stock: { decrement: item.quantity } } });
      }
    }
    if (order.promoCodeId) {
      await tx.promoCode.update({ where: { id: order.promoCodeId }, data: { usedCount: { increment: 1 } } });
    }
    return tx.order.update({ where: { id: orderId }, data: { status: "PAID", paidAt: new Date() } });
  });
}

const STOCK_TAKEN = new Set(["PAID", "PREPARING", "SHIPPED", "DELIVERED"]);

// Annulation / remboursement : on remet en stock si le stock avait été retiré.
export async function restockIfNeeded(tx: Prisma.TransactionClient, orderId: number) {
  const order = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: { items: true } });
  if (!STOCK_TAKEN.has(order.status)) return;
  for (const item of order.items) {
    if (item.variantId) {
      await tx.productVariant.update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } });
    }
  }
}
