// Teste le parcours de paiement avec un faux Stripe (aucun appel réseau) mais de
// vraies signatures de webhook. À lancer sur une base jetable, dont le nom finit
// par « _check », migrée et remplie (db:seed, db:demo) :
//   DATABASE_URL=mysql://…/malikat_v2_check npm run check:stripe
import assert from "node:assert/strict";
import "dotenv/config";

if (!/_check$/.test(process.env.DATABASE_URL ?? "")) throw new Error("Base jetable « …_check » obligatoire");
const WHSEC = "whsec_check";
Object.assign(process.env, {
  STRIPE_SECRET_KEY: "sk_test_check", STRIPE_WEBHOOK_SECRET: WHSEC, PORT: "4398",
  PUBLIC_URL: "https://example.test/test", FRONTEND_INTERNAL_URL: "http://127.0.0.1:9",
});

const { stripe } = await import("../src/lib/payments.js");
const { prisma } = await import("../src/db.js");
await import("../src/server.js");
await new Promise((r) => setTimeout(r, 500));

/* eslint-disable @typescript-eslint/no-explicit-any */
const sessions = new Map<string, any>();
let refunds = 0;
const s = stripe as any;
s.checkout.sessions.create = async (p: any) => {
  const id = `cs_test_${sessions.size + 1}`;
  const session = { id, object: "checkout.session", status: "open", payment_status: "unpaid", payment_intent: null, url: `https://checkout.stripe.com/${id}`, params: p };
  sessions.set(id, session);
  return session;
};
s.checkout.sessions.retrieve = async (id: string) => sessions.get(id);
s.checkout.sessions.expire = async (id: string) => Object.assign(sessions.get(id), { status: "expired" });
s.refunds.create = async () => {
  if (refunds++) throw Object.assign(new Error("already refunded"), { code: "charge_already_refunded" });
};

const base = "http://127.0.0.1:4398/api";
let cookie = "";
async function call(method: string, path: string, body?: unknown) {
  const r = await fetch(base + path, { method, headers: { "content-type": "application/json", cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
  const set = r.headers.getSetCookie();
  if (set.length) cookie = set[0].split(";")[0];
  return { status: r.status, body: (await r.json().catch(() => null)) as any };
}
async function webhook(type: string, object: unknown, secret = WHSEC) {
  const payload = JSON.stringify({ id: "evt_1", object: "event", type, data: { object } });
  const signature = stripe!.webhooks.generateTestHeaderString({ payload, secret });
  return (await fetch(`${base}/webhooks/stripe`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": signature }, body: payload })).status;
}

const variant = await prisma.productVariant.findFirstOrThrow({ where: { stock: { gte: 5 }, product: { status: "ACTIVE" } } });
const zone = await prisma.shippingZone.findFirstOrThrow();
const stock = async () => (await prisma.productVariant.findUniqueOrThrow({ where: { id: variant.id } })).stock;
const status = async (number: string) => (await prisma.order.findUniqueOrThrow({ where: { number } })).status;
async function order() {
  const r = await call("POST", "/checkout", { items: [{ variantId: variant.id, quantity: 1 }], shippingZoneId: zone.id, email: "test@example.com", phone: "0501234567", fullName: "Test Check", area: "Marina", locale: "ar" });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const session = [...sessions.values()].at(-1)!;
  const row = await prisma.order.findUniqueOrThrow({ where: { number: r.body.number } });
  return { number: r.body.number as string, id: row.id, total: Number(row.total), session };
}
const pay = (session: any, n: number) => Object.assign(session, { status: "complete", payment_status: "paid", payment_intent: `pi_${n}` });
const ok = (label: string) => console.log(`✓ ${label}`);
const start = await stock();

const a = await order();
assert.equal(a.session.params.line_items[0].price_data.unit_amount, Math.round(a.total * 100));
assert.equal(a.session.params.line_items[0].price_data.currency, "aed");
assert.equal(a.session.params.locale, "ar");
assert.equal(a.session.params.success_url, `https://example.test/test/ar/checkout/success?order=${a.number}`);
ok("session : montant en fils, AED, arabe, adresse de retour");

assert.equal(await webhook("checkout.session.completed", pay({ ...a.session }, 1), "whsec_faux"), 400);
assert.equal(await status(a.number), "NEW");
ok("webhook avec une fausse signature refusé");

pay(a.session, 1);
await Promise.all([1, 2, 3].map(() => webhook("checkout.session.completed", a.session)));
assert.equal(await status(a.number), "PAID");
assert.equal(await stock(), start - 1);
ok("webhook reçu 3 fois en même temps : payée, stock retiré une seule fois");

const b = await order();
pay(b.session, 2);
assert.equal((await call("GET", `/orders/confirmation/${b.number}`)).body.status, "PAID");
await webhook("checkout.session.completed", b.session);
assert.equal(await stock(), start - 2);
ok("webhook en retard : la page de confirmation valide la commande elle-même");

const login = await call("POST", "/admin/login", { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD });
assert.equal(login.status, 200);
assert.equal((await call("PUT", `/admin/orders/${a.id}/status`, { status: "CANCELLED" })).status, 409);
ok("commande payée : annulation sans remboursement refusée");

assert.equal((await call("POST", `/admin/orders/${a.id}/refund`)).status, 200);
await webhook("charge.refunded", { object: "charge", refunded: true, payment_intent: "pi_1", amount_refunded: 100 });
await webhook("checkout.session.completed", a.session);
assert.equal(await status(a.number), "REFUNDED");
assert.equal(await stock(), start - 1);
ok("remboursement depuis l'admin + webhook : stock rendu une seule fois");

await webhook("charge.refunded", { object: "charge", refunded: true, payment_intent: "pi_2", amount_refunded: 100 });
assert.equal(await status(b.number), "REFUNDED");
assert.equal(await stock(), start);
ok("remboursement fait dans Stripe : commande mise à jour");

const c = await order();
assert.equal((await call("PUT", `/admin/orders/${c.id}/status`, { status: "CANCELLED" })).status, 200);
assert.equal(c.session.status, "expired");
ok("commande non payée annulée : lien de paiement fermé");

const d = await order();
pay(d.session, 4);
assert.equal((await call("PUT", `/admin/orders/${d.id}/status`, { status: "CANCELLED" })).status, 409);
assert.equal(await status(d.number), "PAID");
ok("paiement arrivé pendant l'annulation : la commande reste payée");

assert.equal((await call("POST", `/payments/mock/${d.number}`, { outcome: "success" })).status, 404);
ok("paiement simulé impossible quand Stripe est actif");

await prisma.$disconnect();
process.exit(0);
