// API publique de la boutique : catalogue, panier, paiement, suivi de commande.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { env } from "../env.js";
import { HttpError } from "../lib/http.js";
import { optionalCustomer } from "../lib/auth.js";
import { productInclude, toPublicProduct, getSettings, PUBLIC_SETTING_KEYS, money } from "../lib/catalog.js";
import { quoteCart, createOrder, markOrderPaid } from "../lib/orders.js";
import { startPayment, syncOrderPayment } from "../lib/payments.js";
import type { Prisma } from "../generated/prisma/client.js";
import { cartItems, email, locale, optText, uaePhone, normalizeUaePhone } from "../lib/validation.js";

export const shop = Router();

shop.get("/categories", async (_req, res) => {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    orderBy: { sortOrder: "asc" },
    select: { id: true, slug: true, nameAr: true, nameEn: true },
  });
  res.json(categories);
});

// Catalogue. Filtres : category, sizes (S,M), minPrice, maxPrice, inStock=1, sort
shop.get("/products", async (req, res) => {
  const q = z
    .object({
      category: z.string().optional(),
      sizes: z.string().optional(),
      minPrice: z.coerce.number().optional(),
      maxPrice: z.coerce.number().optional(),
      inStock: z.string().optional(),
      featured: z.string().optional(),
      sort: z.enum(["new", "price_asc", "price_desc", "featured"]).default("featured"),
    })
    .parse(req.query);

  const sizes = q.sizes?.split(",").filter(Boolean);
  const products = await prisma.product.findMany({
    where: {
      status: "ACTIVE",
      ...(q.category ? { category: { slug: q.category } } : {}),
      ...(q.featured ? { isFeatured: true } : {}),
      price: { gte: q.minPrice, lte: q.maxPrice },
      ...(sizes?.length || q.inStock
        ? {
            variants: {
              some: {
                isActive: true,
                ...(sizes?.length ? { size: { in: sizes } } : {}),
                ...(q.inStock ? { stock: { gt: 0 } } : {}),
              },
            },
          }
        : {}),
    },
    include: productInclude,
    orderBy:
      q.sort === "price_asc"
        ? { price: "asc" }
        : q.sort === "price_desc"
          ? { price: "desc" }
          : q.sort === "new"
            ? { createdAt: "desc" }
            : [{ isFeatured: "desc" }, { createdAt: "desc" }],
  });
  res.json(products.map(toPublicProduct));
});

shop.get("/products/:slug", async (req, res) => {
  const p = await prisma.product.findFirst({ where: { slug: req.params.slug, status: "ACTIVE" }, include: productInclude });
  if (!p) throw new HttpError(404, "Product not found");
  res.json(toPublicProduct(p));
});

shop.get("/shipping-zones", async (_req, res) => {
  const zones = await prisma.shippingZone.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
  res.json(
    zones.map((z) => ({
      id: z.id,
      code: z.code,
      nameAr: z.nameAr,
      nameEn: z.nameEn,
      fee: money(z.fee),
      freeAbove: money(z.freeAbove),
      etaDaysMin: z.etaDaysMin,
      etaDaysMax: z.etaDaysMax,
    })),
  );
});

shop.get("/settings", async (_req, res) => {
  const all = await getSettings();
  const pub = Object.fromEntries(PUBLIC_SETTING_KEYS.map((k) => [k, all[k] ?? null]));
  res.json({ ...pub, paymentMode: env.PAYMENT_MODE });
});

// Totaux du panier (sous-total, remise, livraison, TVA incluse)
shop.post("/cart/quote", async (req, res) => {
  const body = z
    .object({
      items: cartItems,
      shippingZoneId: z.number().int().positive().optional().nullable(),
      promoCode: z.string().max(40).optional().nullable(),
    })
    .parse(req.body);
  res.json(await quoteCart(body));
});

const checkoutSchema = z.object({
  items: cartItems.min(1),
  shippingZoneId: z.number().int().positive(),
  promoCode: z.string().max(40).optional().nullable(),
  email,
  phone: uaePhone,
  fullName: z.string().trim().min(2).max(120),
  area: z.string().trim().min(2).max(120),
  street: optText(),
  building: optText(),
  apartment: optText(),
  landmark: optText(),
  customerNote: optText(1000),
  locale,
  saveAddress: z.boolean().optional(),
});

shop.post("/checkout", optionalCustomer, async (req, res) => {
  const body = checkoutSchema.parse(req.body);
  const order = await createOrder({ ...body, customerId: req.customerId ?? null });

  // Cliente connectée : on garde l'adresse pour la prochaine fois
  if (req.customerId && body.saveAddress) {
    const count = await prisma.address.count({ where: { customerId: req.customerId } });
    await prisma.address.create({
      data: {
        customerId: req.customerId,
        fullName: body.fullName,
        phone: body.phone,
        shippingZoneId: body.shippingZoneId,
        area: body.area,
        street: body.street,
        building: body.building,
        apartment: body.apartment,
        landmark: body.landmark,
        isDefault: count === 0,
      },
    });
  }

  const { redirectUrl } = await startPayment(order);
  res.status(201).json({ number: order.number, redirectUrl });
});

// Paiement simulé (seulement sans clé Stripe) : page /checkout/mock du front
shop.post("/payments/mock/:number", async (req, res) => {
  if (env.PAYMENT_MODE !== "mock") throw new HttpError(404, "Not found");
  const { outcome } = z.object({ outcome: z.enum(["success", "fail"]) }).parse(req.body);
  const order = await prisma.order.findUnique({ where: { number: req.params.number }, include: { payments: true } });
  if (!order) throw new HttpError(404, "Order not found");
  const payment = order.payments.find((p) => p.provider === "mock" && p.status === "PENDING");
  if (!payment) throw new HttpError(409, "No pending payment");
  if (outcome === "fail") {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
  } else {
    await markOrderPaid(order.id, { id: payment.id });
  }
  res.json({ ok: true });
});

// Résumé d'une commande (page de confirmation / suivi) : numéro + téléphone
shop.get("/orders/track", async (req, res) => {
  const q = z.object({ number: z.string().trim().toUpperCase(), phone: z.string() }).parse(req.query);
  const phone = normalizeUaePhone(q.phone);
  const order = await prisma.order.findUnique({ where: { number: q.number }, include: { items: true } });
  if (!order || !phone || order.phone !== phone) throw new HttpError(404, "Order not found");
  res.json(publicOrder(order));
});

// Confirmation juste après paiement (sans téléphone, limitée aux 2 dernières heures)
shop.get("/orders/confirmation/:number", async (req, res) => {
  const find = () => prisma.order.findUnique({ where: { number: req.params.number }, include: { items: true } });
  let order = await find();
  if (order?.status === "NEW") {
    await syncOrderPayment(order.id); // au cas où le webhook tarde
    order = await find();
  }
  if (!order || Date.now() - order.createdAt.getTime() > 2 * 3600_000) throw new HttpError(404, "Order not found");
  res.json(publicOrder(order));
});

type OrderWithItems = Prisma.OrderGetPayload<{ include: { items: true } }>;

export function publicOrder(o: OrderWithItems) {
  return {
    number: o.number,
    status: o.status,
    createdAt: o.createdAt,
    paidAt: o.paidAt,
    shippedAt: o.shippedAt,
    deliveredAt: o.deliveredAt,
    trackingNumber: o.trackingNumber,
    fullName: o.fullName,
    emirate: o.emirate,
    area: o.area,
    subtotal: money(o.subtotal),
    discount: money(o.discount),
    shippingFee: money(o.shippingFee),
    total: money(o.total),
    vatAmount: money(o.vatAmount),
    items: o.items.map((i) => ({
      nameAr: i.nameAr,
      nameEn: i.nameEn,
      size: i.size,
      quantity: i.quantity,
      unitPrice: money(i.unitPrice),
      lineTotal: money(i.lineTotal),
    })),
  };
}
