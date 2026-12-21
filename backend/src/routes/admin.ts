// API du back-office. Toutes les routes (sauf login) exigent une session admin.
import { Router } from "express";
import multer from "multer";
import { z } from "zod";
import { prisma } from "../db.js";
import { HttpError, intParam } from "../lib/http.js";
import { hashPassword, verifyPassword, setSession, clearSession, requireAdmin } from "../lib/auth.js";
import { saveProductImage, deleteProductImage } from "../lib/images.js";
import { revalidateShop } from "../lib/revalidate.js";
import { imageUrls, money, getSettings } from "../lib/catalog.js";
import { markOrderRefunded } from "../lib/orders.js";
import { closePendingPayments, stripe } from "../lib/payments.js";
import { ALL_SIZES } from "../lib/sizeCalc.js";
import type { Prisma } from "../generated/prisma/client.js";

export const admin = Router();

// ─── Connexion ──────────────────────────────────────────────────────────────

admin.post("/login", async (req, res) => {
  const body = z.object({ email: z.string().trim().toLowerCase(), password: z.string() }).parse(req.body);
  const user = await prisma.adminUser.findUnique({ where: { email: body.email } });
  if (!user || !user.isActive || !(await verifyPassword(body.password, user.passwordHash))) {
    throw new HttpError(401, "Wrong email or password");
  }
  await prisma.adminUser.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  setSession(res, "admin", user.id);
  res.json({ id: user.id, email: user.email, name: user.name });
});

admin.post("/logout", (_req, res) => {
  clearSession(res, "admin");
  res.json({ ok: true });
});

admin.use(requireAdmin);

admin.get("/me", async (req, res) => {
  const u = await prisma.adminUser.findUnique({ where: { id: req.adminId! }, select: { id: true, email: true, name: true } });
  if (!u) throw new HttpError(401, "Not signed in");
  res.json(u);
});

admin.put("/me/password", async (req, res) => {
  const body = z.object({ current: z.string(), next: z.string().min(10) }).parse(req.body);
  const u = await prisma.adminUser.findUniqueOrThrow({ where: { id: req.adminId! } });
  if (!(await verifyPassword(body.current, u.passwordHash))) throw new HttpError(400, "Current password is wrong");
  await prisma.adminUser.update({ where: { id: u.id }, data: { passwordHash: await hashPassword(body.next) } });
  res.json({ ok: true });
});

// ─── Statistiques ───────────────────────────────────────────────────────────

const SOLD = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"] as const;

admin.get("/stats", async (req, res) => {
  const days = z.coerce.number().int().min(1).max(365).default(30).parse(req.query.days);
  const since = new Date(Date.now() - days * 86_400_000);
  since.setHours(0, 0, 0, 0);

  const [sold, byStatus, top, lowStock, recent, customers] = await Promise.all([
    prisma.order.findMany({
      where: { status: { in: [...SOLD] }, paidAt: { gte: since } },
      select: { total: true, paidAt: true },
    }),
    prisma.order.groupBy({ by: ["status"], _count: true, where: { createdAt: { gte: since } } }),
    prisma.orderItem.groupBy({
      by: ["productCode", "nameEn", "nameAr"],
      where: { order: { status: { in: [...SOLD] }, paidAt: { gte: since } } },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
    prisma.productVariant.findMany({
      where: { isActive: true, stock: { lte: 2 }, product: { status: "ACTIVE" } },
      include: { product: { select: { id: true, code: true, nameEn: true } } },
      orderBy: { stock: "asc" },
      take: 10,
    }),
    prisma.order.findMany({
      where: { NOT: { status: "NEW" } },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, number: true, fullName: true, total: true, status: true, createdAt: true },
    }),
    prisma.customer.count({ where: { createdAt: { gte: since } } }),
  ]);

  const revenue = sold.reduce((s, o) => s + Number(o.total), 0);
  // Une barre par jour, en heure de Dubaï
  const dubaiDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
  const series: Record<string, number> = {};
  for (let i = days - 1; i >= 0; i--) series[dubaiDay(new Date(Date.now() - i * 86_400_000))] = 0;
  for (const o of sold) {
    const k = dubaiDay(o.paidAt!);
    if (k in series) series[k] += Number(o.total);
  }

  res.json({
    days,
    revenue: Math.round(revenue * 100) / 100,
    orders: sold.length,
    averageOrder: sold.length ? Math.round((revenue / sold.length) * 100) / 100 : 0,
    newCustomers: customers,
    byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count])),
    revenueByDay: Object.entries(series).map(([date, total]) => ({ date, total: Math.round(total * 100) / 100 })),
    topProducts: top.map((t) => ({
      code: t.productCode,
      nameEn: t.nameEn,
      nameAr: t.nameAr,
      quantity: t._sum.quantity ?? 0,
      revenue: money(t._sum.lineTotal) ?? 0,
    })),
    lowStock: lowStock.map((v) => ({ productId: v.product.id, code: v.product.code, nameEn: v.product.nameEn, size: v.size, stock: v.stock })),
    recentOrders: recent.map((o) => ({ ...o, total: money(o.total) })),
  });
});

// ─── Catégories ─────────────────────────────────────────────────────────────

const categorySchema = z.object({
  slug: z.string().trim().regex(/^[a-z0-9-]+$/),
  nameAr: z.string().trim().min(1),
  nameEn: z.string().trim().min(1),
  sortOrder: z.number().int().default(0),
  isActive: z.boolean().default(true),
});

admin.get("/categories", async (_req, res) => {
  res.json(await prisma.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } }));
});
admin.post("/categories", async (req, res) => {
  res.status(201).json(await prisma.category.create({ data: categorySchema.parse(req.body) }));
  revalidateShop();
});
admin.put("/categories/:id", async (req, res) => {
  res.json(await prisma.category.update({ where: { id: intParam(req.params.id) }, data: categorySchema.parse(req.body) }));
  revalidateShop();
});
admin.delete("/categories/:id", async (req, res) => {
  const id = intParam(req.params.id);
  if (await prisma.product.count({ where: { categoryId: id } })) throw new HttpError(409, "Category still has products");
  await prisma.category.delete({ where: { id } });
  res.json({ ok: true });
});

// ─── Tableaux de tailles ────────────────────────────────────────────────────

const sizeName = z.enum(ALL_SIZES);
const bound = z.number().nullable();
const sizeChartSchema = z
  .object({
    code: z.string().trim().min(1).max(40),
    name: z.string().trim().min(1),
    method: z.enum(["HEIGHT_WEIGHT", "WEIGHT_THRESHOLD"]),
    heightRanges: z.array(z.object({ maxHeight: bound, size: sizeName })).nullable().optional(),
    upwardRules: z.array(z.object({ maxDeviation: bound, steps: z.number().int().min(0).max(10) })).nullable().optional(),
    downwardRules: z.array(z.object({ maxDeviation: bound, steps: z.number().int().min(0).max(10) })).nullable().optional(),
    weightThresholds: z
      .object({ below: sizeName, atOrAbove: sizeName, ranges: z.array(z.object({ maxHeight: bound, threshold: z.number() })).min(1) })
      .nullable()
      .optional(),
    notes: z.string().nullable().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.method === "HEIGHT_WEIGHT" && (!v.heightRanges?.length || !v.upwardRules?.length || !v.downwardRules?.length)) {
      ctx.addIssue({ code: "custom", message: "Height ranges and both adjustment tables are required" });
    }
    if (v.method === "WEIGHT_THRESHOLD" && !v.weightThresholds) {
      ctx.addIssue({ code: "custom", message: "Weight thresholds are required" });
    }
  });

const jsonOrNull = (v: unknown) => (v == null ? undefined : (v as Prisma.InputJsonValue));
const chartData = (b: z.infer<typeof sizeChartSchema>) => ({
  code: b.code,
  name: b.name,
  method: b.method,
  heightRanges: jsonOrNull(b.heightRanges),
  upwardRules: jsonOrNull(b.upwardRules),
  downwardRules: jsonOrNull(b.downwardRules),
  weightThresholds: jsonOrNull(b.weightThresholds),
  notes: b.notes ?? null,
});

admin.get("/size-charts", async (_req, res) => {
  res.json(await prisma.sizeChart.findMany({ orderBy: { code: "asc" }, include: { products: { select: { id: true, code: true } } } }));
});
admin.get("/size-charts/:id", async (req, res) => {
  res.json(
    await prisma.sizeChart.findUniqueOrThrow({
      where: { id: intParam(req.params.id) },
      include: { products: { select: { id: true, code: true, nameEn: true } } },
    }),
  );
});
admin.post("/size-charts", async (req, res) => {
  res.status(201).json(await prisma.sizeChart.create({ data: chartData(sizeChartSchema.parse(req.body)) }));
});
admin.put("/size-charts/:id", async (req, res) => {
  res.json(await prisma.sizeChart.update({ where: { id: intParam(req.params.id) }, data: chartData(sizeChartSchema.parse(req.body)) }));
  revalidateShop();
});
admin.delete("/size-charts/:id", async (req, res) => {
  const id = intParam(req.params.id);
  if (await prisma.product.count({ where: { sizeChartId: id } })) throw new HttpError(409, "Size chart is used by products");
  await prisma.sizeChart.delete({ where: { id } });
  res.json({ ok: true });
});

// ─── Produits ───────────────────────────────────────────────────────────────

admin.get("/products", async (req, res) => {
  const q = z.object({ search: z.string().optional(), status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]).optional() }).parse(req.query);
  const products = await prisma.product.findMany({
    where: {
      status: q.status,
      ...(q.search ? { OR: [{ code: { contains: q.search } }, { nameEn: { contains: q.search } }, { nameAr: { contains: q.search } }] } : {}),
    },
    include: { category: true, images: { orderBy: { sortOrder: "asc" }, take: 1 }, variants: { orderBy: { sortOrder: "asc" } } },
    orderBy: { updatedAt: "desc" },
  });
  res.json(
    products.map((p) => ({
      id: p.id,
      code: p.code,
      slug: p.slug,
      nameAr: p.nameAr,
      nameEn: p.nameEn,
      price: money(p.price),
      status: p.status,
      isFeatured: p.isFeatured,
      category: p.category.nameEn,
      image: p.images[0] ? imageUrls(p.images[0].path).sm : null,
      stock: p.variants.reduce((s, v) => s + v.stock, 0),
      sizes: p.variants.map((v) => ({ size: v.size, stock: v.stock })),
      updatedAt: p.updatedAt,
    })),
  );
});

admin.get("/products/:id", async (req, res) => {
  const p = await prisma.product.findUniqueOrThrow({
    where: { id: intParam(req.params.id) },
    include: { images: { orderBy: { sortOrder: "asc" } }, variants: { orderBy: { sortOrder: "asc" } } },
  });
  res.json({
    ...p,
    price: money(p.price),
    compareAtPrice: money(p.compareAtPrice),
    images: p.images.map((i) => ({ ...i, ...imageUrls(i.path) })),
  });
});

const variantSchema = z.object({
  id: z.number().int().optional(),
  size: sizeName,
  sizeNumber: z.string().trim().max(16).nullable().optional(),
  label: z.string().trim().max(16).nullable().optional(),
  sku: z.string().trim().min(1).max(60),
  stock: z.number().int().min(0),
  measurements: z.record(z.string(), z.number()).nullable().optional(),
  isActive: z.boolean().default(true),
});

const productSchema = z.object({
  code: z.string().trim().min(1).max(40),
  slug: z.string().trim().regex(/^[a-z0-9-]+$/),
  nameAr: z.string().trim().min(1),
  nameEn: z.string().trim().min(1),
  descriptionAr: z.string().nullable().optional(),
  descriptionEn: z.string().nullable().optional(),
  noteAr: z.string().nullable().optional(),
  noteEn: z.string().nullable().optional(),
  price: z.number().min(0),
  compareAtPrice: z.number().min(0).nullable().optional(),
  status: z.enum(["DRAFT", "ACTIVE", "ARCHIVED"]),
  isFeatured: z.boolean().default(false),
  measurementDefs: z.array(z.object({ key: z.string().min(1), labelAr: z.string(), labelEn: z.string() })),
  categoryId: z.number().int(),
  sizeChartId: z.number().int().nullable().optional(),
  variants: z.array(variantSchema),
});

function productFields(b: z.infer<typeof productSchema>) {
  const { variants: _v, ...rest } = b;
  return { ...rest, compareAtPrice: rest.compareAtPrice ?? null, sizeChartId: rest.sizeChartId ?? null };
}

async function saveVariants(tx: Prisma.TransactionClient, productId: number, variants: z.infer<typeof variantSchema>[]) {
  const existing = await tx.productVariant.findMany({ where: { productId }, include: { _count: { select: { orderItems: true } } } });
  const keep = new Set(variants.filter((v) => v.id).map((v) => v.id));
  for (const old of existing) {
    if (keep.has(old.id)) continue;
    // Taille retirée : supprimée si jamais commandée, sinon désactivée (historique des commandes)
    if (old._count.orderItems) await tx.productVariant.update({ where: { id: old.id }, data: { isActive: false } });
    else await tx.productVariant.delete({ where: { id: old.id } });
  }
  for (const v of variants) {
    const data = {
      size: v.size,
      sizeNumber: v.sizeNumber ?? null,
      label: v.label ?? null,
      sku: v.sku,
      stock: v.stock,
      measurements: v.measurements ?? undefined,
      isActive: v.isActive,
      sortOrder: ALL_SIZES.indexOf(v.size), // toujours XS → 6XL
    };
    if (v.id) await tx.productVariant.update({ where: { id: v.id }, data });
    else await tx.productVariant.create({ data: { ...data, productId } });
  }
}

admin.post("/products", async (req, res) => {
  const body = productSchema.parse(req.body);
  const product = await prisma.$transaction(async (tx) => {
    const p = await tx.product.create({ data: productFields(body) });
    await saveVariants(tx, p.id, body.variants);
    return p;
  });
  revalidateShop();
  res.status(201).json({ id: product.id });
});

admin.put("/products/:id", async (req, res) => {
  const id = intParam(req.params.id);
  const body = productSchema.parse(req.body);
  await prisma.$transaction(async (tx) => {
    await tx.product.update({ where: { id }, data: productFields(body) });
    await saveVariants(tx, id, body.variants);
  });
  revalidateShop();
  res.json({ id });
});

admin.delete("/products/:id", async (req, res) => {
  const id = intParam(req.params.id);
  const ordered = await prisma.orderItem.count({ where: { variant: { productId: id } } });
  if (ordered) {
    await prisma.product.update({ where: { id }, data: { status: "ARCHIVED" } });
    res.json({ archived: true });
  } else {
    const images = await prisma.productImage.findMany({ where: { productId: id } });
    await prisma.product.delete({ where: { id } });
    await Promise.all(images.map((i) => deleteProductImage(i.path)));
    res.json({ deleted: true });
  }
  revalidateShop();
});

// Photos : glisser-déposer (plusieurs fichiers), suppression, ordre
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 12 },
  fileFilter: (_req, file, cb) => cb(null, /^image\/(jpeg|png|webp|heic|heif|avif)$/.test(file.mimetype)),
});

admin.post("/products/:id/images", upload.array("files", 12), async (req, res) => {
  const id = intParam(req.params.id);
  const product = await prisma.product.findUniqueOrThrow({ where: { id }, include: { _count: { select: { images: true } } } });
  const files = (req.files as Express.Multer.File[]) ?? [];
  if (!files.length) throw new HttpError(400, "No image received (JPEG, PNG, WebP)");
  let order = product._count.images;
  const created = [];
  for (const f of files) {
    const saved = await saveProductImage(f.buffer, product.code.toLowerCase().replace(/[^a-z0-9-]/g, ""));
    created.push(
      await prisma.productImage.create({
        data: { productId: id, path: saved.path, width: saved.width, height: saved.height, sortOrder: order++ },
      }),
    );
  }
  revalidateShop();
  res.status(201).json(created.map((i) => ({ ...i, ...imageUrls(i.path) })));
});

admin.put("/products/:id/images/order", async (req, res) => {
  const id = intParam(req.params.id);
  const { ids } = z.object({ ids: z.array(z.number().int()) }).parse(req.body);
  await prisma.$transaction(ids.map((imageId, i) => prisma.productImage.updateMany({ where: { id: imageId, productId: id }, data: { sortOrder: i } })));
  revalidateShop();
  res.json({ ok: true });
});

admin.delete("/images/:id", async (req, res) => {
  const img = await prisma.productImage.delete({ where: { id: intParam(req.params.id) } });
  await deleteProductImage(img.path);
  revalidateShop();
  res.json({ ok: true });
});

// ─── Commandes ──────────────────────────────────────────────────────────────

const ORDER_STATUSES = ["NEW", "PAID", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"] as const;

admin.get("/orders", async (req, res) => {
  const q = z
    .object({
      status: z.enum(ORDER_STATUSES).optional(),
      search: z.string().optional(),
      page: z.coerce.number().int().min(1).default(1),
      includeUnpaid: z.string().optional(),
    })
    .parse(req.query);
  const where: Prisma.OrderWhereInput = {
    ...(q.status ? { status: q.status } : q.includeUnpaid ? {} : { NOT: { status: "NEW" } }),
    ...(q.search
      ? { OR: [{ number: { contains: q.search } }, { fullName: { contains: q.search } }, { phone: { contains: q.search } }, { email: { contains: q.search } }] }
      : {}),
  };
  const take = 25;
  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (q.page - 1) * take,
      take,
      include: { _count: { select: { items: true } } },
    }),
  ]);
  res.json({
    total,
    page: q.page,
    pages: Math.max(1, Math.ceil(total / take)),
    orders: orders.map((o) => ({
      id: o.id,
      number: o.number,
      status: o.status,
      fullName: o.fullName,
      phone: o.phone,
      emirate: o.emirate,
      total: money(o.total),
      items: o._count.items,
      createdAt: o.createdAt,
    })),
  });
});

const orderDetail = (id: number) =>
  prisma.order.findUniqueOrThrow({
    where: { id },
    include: { items: true, payments: true, promoCode: { select: { code: true } }, customer: { select: { id: true, email: true } } },
  });

function serializeOrder(o: Awaited<ReturnType<typeof orderDetail>>) {
  return {
    ...o,
    subtotal: money(o.subtotal),
    discount: money(o.discount),
    shippingFee: money(o.shippingFee),
    total: money(o.total),
    vatAmount: money(o.vatAmount),
    items: o.items.map((i) => ({ ...i, unitPrice: money(i.unitPrice), lineTotal: money(i.lineTotal) })),
    payments: o.payments.map((p) => ({ ...p, amount: money(p.amount), refundedAmount: money(p.refundedAmount) })),
  };
}

admin.get("/orders/:id", async (req, res) => {
  res.json(serializeOrder(await orderDetail(intParam(req.params.id))));
});

// Changement de statut (le remboursement a sa propre route)
admin.put("/orders/:id/status", async (req, res) => {
  const id = intParam(req.params.id);
  const body = z
    .object({ status: z.enum(["PAID", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED"]), trackingNumber: z.string().max(100).optional().nullable() })
    .parse(req.body);
  const order = await prisma.order.findUniqueOrThrow({ where: { id } });
  // Statuts autorisés depuis chaque statut (on ne revient pas en arrière).
  // Garder le même statut sert à mettre à jour le numéro de suivi.
  const ALLOWED: Record<string, string[]> = {
    NEW: ["CANCELLED"],
    PAID: ["PAID", "PREPARING", "SHIPPED"], // payée : on rembourse, on n'annule pas
    PREPARING: ["PREPARING", "SHIPPED"],
    SHIPPED: ["SHIPPED", "DELIVERED"],
    DELIVERED: ["DELIVERED"],
    CANCELLED: [],
    REFUNDED: [],
  };
  if (!ALLOWED[order.status].includes(body.status)) {
    throw new HttpError(409, `An order that is ${order.status.toLowerCase()} cannot be marked ${body.status.toLowerCase()}`);
  }

  if (body.status === "CANCELLED") await closePendingPayments(id);
  // Le statut lu plus haut fait partie de la condition : si un paiement vient
  // d'arriver entre-temps, rien n'est écrasé.
  const { count } = await prisma.order.updateMany({
    where: { id, status: order.status },
    data: {
      status: body.status,
      trackingNumber: body.trackingNumber ?? order.trackingNumber,
      ...(body.status === "SHIPPED" && !order.shippedAt ? { shippedAt: new Date() } : {}),
      ...(body.status === "DELIVERED" && !order.deliveredAt ? { deliveredAt: new Date() } : {}),
      ...(body.status === "CANCELLED" ? { cancelledAt: new Date() } : {}),
    },
  });
  if (!count) throw new HttpError(409, "This order has just changed, please reload the page");
  revalidateShop();
  res.json(serializeOrder(await orderDetail(id)));
});

admin.put("/orders/:id/note", async (req, res) => {
  const id = intParam(req.params.id);
  const { adminNote } = z.object({ adminNote: z.string().max(2000).nullable() }).parse(req.body);
  await prisma.order.update({ where: { id }, data: { adminNote } });
  res.json(serializeOrder(await orderDetail(id)));
});

// Remboursement total en un clic (Stripe ou paiement simulé)
admin.post("/orders/:id/refund", async (req, res) => {
  const id = intParam(req.params.id);
  const order = await orderDetail(id);
  const payment = order.payments.find((p) => p.status === "SUCCEEDED");
  if (!payment) throw new HttpError(409, "No successful payment found");

  if (payment.provider === "stripe") {
    if (!stripe || !payment.stripePaymentIntentId) throw new HttpError(500, "Stripe is not configured");
    try {
      await stripe.refunds.create({ payment_intent: payment.stripePaymentIntentId });
    } catch (e) {
      // Déjà remboursé (double clic, ou fait dans Stripe) : on met juste la commande à jour
      const { code, message } = e as { code?: string; message: string };
      if (code !== "charge_already_refunded") throw new HttpError(502, `Stripe: ${message}`);
    }
  }
  await markOrderRefunded(id, payment.id);
  revalidateShop();
  res.json(serializeOrder(await orderDetail(id)));
});

// ─── Clientes ───────────────────────────────────────────────────────────────

admin.get("/customers", async (req, res) => {
  const search = z.string().optional().parse(req.query.search);
  const customers = await prisma.customer.findMany({
    where: search
      ? { OR: [{ email: { contains: search } }, { firstName: { contains: search } }, { lastName: { contains: search } }, { phone: { contains: search } }] }
      : {},
    include: { fitProfile: true, orders: { where: { status: { in: [...SOLD] } }, select: { total: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });
  res.json(
    customers.map((c) => ({
      id: c.id,
      email: c.email,
      phone: c.phone,
      name: [c.firstName, c.lastName].filter(Boolean).join(" "),
      hasAccount: Boolean(c.passwordHash),
      fit: c.fitProfile ? { heightCm: c.fitProfile.heightCm, weightKg: c.fitProfile.weightKg } : null,
      orders: c.orders.length,
      spent: c.orders.reduce((s, o) => s + Number(o.total), 0),
      createdAt: c.createdAt,
    })),
  );
});

admin.get("/customers/:id", async (req, res) => {
  const c = await prisma.customer.findUniqueOrThrow({
    where: { id: intParam(req.params.id) },
    include: {
      fitProfile: true,
      addresses: { include: { shippingZone: true } },
      orders: { orderBy: { createdAt: "desc" }, select: { id: true, number: true, status: true, total: true, createdAt: true } },
    },
  });
  const { passwordHash, ...rest } = c;
  res.json({ ...rest, hasAccount: Boolean(passwordHash), orders: c.orders.map((o) => ({ ...o, total: money(o.total) })) });
});

// ─── Codes promo ────────────────────────────────────────────────────────────

const promoSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,40}$/),
  type: z.enum(["PERCENT", "FIXED"]),
  value: z.number().positive(),
  minSubtotal: z.number().min(0).nullable().optional(),
  maxUses: z.number().int().positive().nullable().optional(),
  startsAt: z.coerce.date().nullable().optional(),
  endsAt: z.coerce.date().nullable().optional(),
  isActive: z.boolean().default(true),
}).refine((p) => p.type !== "PERCENT" || p.value <= 100, { message: "A percentage cannot exceed 100" });

const promoOut = (p: Prisma.PromoCodeGetPayload<object>) => ({ ...p, value: money(p.value), minSubtotal: money(p.minSubtotal) });

admin.get("/promos", async (_req, res) => {
  res.json((await prisma.promoCode.findMany({ orderBy: { createdAt: "desc" } })).map(promoOut));
});
admin.post("/promos", async (req, res) => {
  res.status(201).json(promoOut(await prisma.promoCode.create({ data: promoSchema.parse(req.body) })));
});
admin.put("/promos/:id", async (req, res) => {
  res.json(promoOut(await prisma.promoCode.update({ where: { id: intParam(req.params.id) }, data: promoSchema.parse(req.body) })));
});
admin.delete("/promos/:id", async (req, res) => {
  const id = intParam(req.params.id);
  if (await prisma.order.count({ where: { promoCodeId: id } })) {
    await prisma.promoCode.update({ where: { id }, data: { isActive: false } });
    res.json({ deactivated: true });
    return;
  }
  await prisma.promoCode.delete({ where: { id } });
  res.json({ deleted: true });
});

// ─── Zones de livraison ─────────────────────────────────────────────────────

const zoneSchema = z.object({
  nameAr: z.string().trim().min(1),
  nameEn: z.string().trim().min(1),
  fee: z.number().min(0),
  freeAbove: z.number().min(0).nullable().optional(),
  etaDaysMin: z.number().int().min(0),
  etaDaysMax: z.number().int().min(0),
  isActive: z.boolean(),
});

admin.get("/shipping-zones", async (_req, res) => {
  const zones = await prisma.shippingZone.findMany({ orderBy: { sortOrder: "asc" } });
  res.json(zones.map((z) => ({ ...z, fee: money(z.fee), freeAbove: money(z.freeAbove) })));
});
admin.put("/shipping-zones/:id", async (req, res) => {
  const z = await prisma.shippingZone.update({ where: { id: intParam(req.params.id) }, data: zoneSchema.parse(req.body) });
  res.json({ ...z, fee: money(z.fee), freeAbove: money(z.freeAbove) });
});

// ─── Paramètres ─────────────────────────────────────────────────────────────

const settingsSchema = z
  .object({
    whatsapp: z.string().max(40),
    instagram: z.string().max(200),
    tiktok: z.string().max(200),
    snapchat: z.string().max(200),
    email: z.string().max(190),
    announcementAr: z.string().max(200),
    announcementEn: z.string().max(200),
    trn: z.string().max(40),
  })
  .partial();

admin.get("/settings", async (_req, res) => {
  res.json(await getSettings());
});
admin.put("/settings", async (req, res) => {
  const body = settingsSchema.parse(req.body);
  await prisma.$transaction(
    Object.entries(body).map(([key, value]) =>
      prisma.setting.upsert({ where: { key }, update: { value: value as string }, create: { key, value: value as string } }),
    ),
  );
  revalidateShop(["settings"]);
  res.json(await getSettings());
});
