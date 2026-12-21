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

type Tx = Prisma.TransactionClient;

async function moveStock(tx: Tx, orderId: number, direction: "take" | "giveBack") {
  const items = await tx.orderItem.findMany({ where: { orderId } });
  for (const item of items) {
    if (!item.variantId) continue;
    const stock = direction === "take" ? { decrement: item.quantity } : { increment: item.quantity };
    await tx.productVariant.update({ where: { id: item.variantId }, data: { stock } });
  }
}

// Paiement confirmé : commande payée, stock décrémenté, code promo compté.
// Peut être appelé plusieurs fois (webhook répété, page de confirmation) : seul
// le premier appel fait passer la commande de NEW à PAID et touche au stock.
export async function markOrderPaid(orderId: number, payment: Prisma.PaymentUpdateInput & { id: number }) {
  return prisma.$transaction(async (tx) => {
    const { id: paymentId, ...paymentData } = payment;
    // Un paiement déjà remboursé ne redevient pas « réussi »
    await tx.payment.updateMany({
      where: { id: paymentId, status: { not: "REFUNDED" } },
      data: { ...(paymentData as Prisma.PaymentUpdateManyMutationInput), status: "SUCCEEDED" },
    });
    const { count } = await tx.order.updateMany({ where: { id: orderId, status: "NEW" }, data: { status: "PAID", paidAt: new Date() } });
    const order = await tx.order.findUniqueOrThrow({ where: { id: orderId } });
    if (!count) return order;
    await moveStock(tx, orderId, "take");
    if (order.promoCodeId) {
      await tx.promoCode.update({ where: { id: order.promoCodeId }, data: { usedCount: { increment: 1 } } });
    }
    return order;
  });
}

// Remboursement total (bouton de l'admin ou remboursement fait dans Stripe).
// Peut aussi être appelé deux fois : le stock n'est rendu qu'une fois.
export async function markOrderRefunded(orderId: number, paymentId: number) {
  return prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findUniqueOrThrow({ where: { id: paymentId } });
    await tx.payment.update({ where: { id: paymentId }, data: { status: "REFUNDED", refundedAmount: payment.amount } });
    const { count } = await tx.order.updateMany({
      where: { id: orderId, status: { in: ["PAID", "PREPARING", "SHIPPED", "DELIVERED"] } },
      data: { status: "REFUNDED" },
    });
    if (count) await moveStock(tx, orderId, "giveBack");
    else await tx.order.updateMany({ where: { id: orderId, status: "CANCELLED" }, data: { status: "REFUNDED" } });
  });
}
