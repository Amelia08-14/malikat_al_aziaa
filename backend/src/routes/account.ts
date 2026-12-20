// Compte cliente : inscription, connexion, profil de taille, commandes, adresses.
import { Router } from "express";
import { z } from "zod";
import { prisma } from "../db.js";
import { env } from "../env.js";
import { HttpError, intParam } from "../lib/http.js";
import { hashPassword, verifyPassword, setSession, clearSession, requireCustomer, randomToken, sha256 } from "../lib/auth.js";
import { email, password, locale, optText, uaePhone } from "../lib/validation.js";
import { publicOrder } from "./shop.js";

export const account = Router();

const me = (id: number) =>
  prisma.customer.findUniqueOrThrow({
    where: { id },
    select: { id: true, email: true, phone: true, firstName: true, lastName: true, locale: true, fitProfile: true },
  });

account.post("/register", async (req, res) => {
  const body = z
    .object({
      email,
      password,
      firstName: z.string().trim().min(1).max(80),
      lastName: optText(80),
      phone: uaePhone.optional(),
      locale,
      fit: z.object({ heightCm: z.number().int().min(120).max(230), weightKg: z.number().int().min(30).max(250) }).optional(),
    })
    .parse(req.body);

  const existing = await prisma.customer.findUnique({ where: { email: body.email } });
  if (existing?.passwordHash) throw new HttpError(409, "Email already registered", "EMAIL_TAKEN");

  const data = {
    email: body.email,
    passwordHash: await hashPassword(body.password),
    firstName: body.firstName,
    lastName: body.lastName,
    phone: body.phone ?? null,
    locale: body.locale,
  };
  const customer = existing
    ? await prisma.customer.update({ where: { id: existing.id }, data })
    : await prisma.customer.create({ data });

  // Rattache les commandes passées en invitée avec le même e-mail
  await prisma.order.updateMany({ where: { email: body.email, customerId: null }, data: { customerId: customer.id } });
  if (body.fit) {
    await prisma.fitProfile.upsert({
      where: { customerId: customer.id },
      update: body.fit,
      create: { customerId: customer.id, ...body.fit },
    });
  }
  setSession(res, "customer", customer.id);
  res.status(201).json(await me(customer.id));
});

account.post("/login", async (req, res) => {
  const body = z.object({ email, password: z.string() }).parse(req.body);
  const customer = await prisma.customer.findUnique({ where: { email: body.email } });
  if (!customer || !(await verifyPassword(body.password, customer.passwordHash))) {
    throw new HttpError(401, "Wrong email or password", "BAD_CREDENTIALS");
  }
  setSession(res, "customer", customer.id);
  res.json(await me(customer.id));
});

account.post("/logout", (_req, res) => {
  clearSession(res, "customer");
  res.json({ ok: true });
});

// Mot de passe oublié : le lien est envoyé par e-mail (service d'envoi à brancher).
// En attendant, il est écrit dans les logs de l'API.
account.post("/forgot", async (req, res) => {
  const body = z.object({ email, locale }).parse(req.body);
  const customer = await prisma.customer.findUnique({ where: { email: body.email } });
  if (customer?.passwordHash) {
    const token = randomToken();
    await prisma.passwordResetToken.create({
      data: { customerId: customer.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + 3600_000) },
    });
    console.log(`[mot de passe oublié] ${body.email} → ${env.PUBLIC_URL}/${body.locale}/account/reset?token=${token}`);
  }
  res.json({ ok: true }); // même réponse que l'e-mail existe ou non
});

account.post("/reset", async (req, res) => {
  const body = z.object({ token: z.string(), password }).parse(req.body);
  const row = await prisma.passwordResetToken.findUnique({ where: { tokenHash: sha256(body.token) } });
  if (!row || row.usedAt || row.expiresAt < new Date()) throw new HttpError(400, "Invalid or expired link", "TOKEN");
  await prisma.$transaction([
    prisma.customer.update({ where: { id: row.customerId }, data: { passwordHash: await hashPassword(body.password) } }),
    prisma.passwordResetToken.update({ where: { id: row.id }, data: { usedAt: new Date() } }),
  ]);
  setSession(res, "customer", row.customerId);
  res.json({ ok: true });
});

account.use(requireCustomer);

account.get("/me", async (req, res) => {
  res.json(await me(req.customerId!));
});

account.put("/me", async (req, res) => {
  const body = z
    .object({ firstName: z.string().trim().min(1).max(80), lastName: optText(80), phone: uaePhone.optional().nullable(), locale })
    .parse(req.body);
  await prisma.customer.update({ where: { id: req.customerId! }, data: body });
  res.json(await me(req.customerId!));
});

account.put("/fit", async (req, res) => {
  const body = z
    .object({ heightCm: z.number().int().min(120).max(230), weightKg: z.number().int().min(30).max(250) })
    .parse(req.body);
  const fit = await prisma.fitProfile.upsert({
    where: { customerId: req.customerId! },
    update: body,
    create: { customerId: req.customerId!, ...body },
  });
  res.json(fit);
});

account.get("/orders", async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { customerId: req.customerId!, NOT: { status: "NEW" } },
    include: { items: true },
    orderBy: { createdAt: "desc" },
  });
  res.json(orders.map(publicOrder));
});

account.get("/addresses", async (req, res) => {
  res.json(
    await prisma.address.findMany({
      where: { customerId: req.customerId! },
      orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }],
    }),
  );
});

account.delete("/addresses/:id", async (req, res) => {
  await prisma.address.deleteMany({ where: { id: intParam(req.params.id), customerId: req.customerId! } });
  res.json({ ok: true });
});
