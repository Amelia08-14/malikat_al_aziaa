// API Malikat Al Azya V2 — point d'entrée Express.
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./env.js";
import { prisma } from "./db.js";
import { errorHandler } from "./lib/http.js";
import { stripe } from "./lib/payments.js";
import { markOrderPaid } from "./lib/orders.js";
import { shop } from "./routes/shop.js";
import { account } from "./routes/account.js";
import { admin } from "./routes/admin.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1); // derrière Nginx
app.use(cors({ origin: env.CORS_ORIGINS, credentials: true }));
app.use(cookieParser());

// Webhook Stripe : corps brut obligatoire pour vérifier la signature
app.post("/api/webhooks/stripe", express.raw({ type: "application/json" }), async (req, res) => {
  if (!stripe || !env.STRIPE_WEBHOOK_SECRET) {
    res.status(404).end();
    return;
  }
  let event;
  try {
    event = stripe.webhooks.constructEvent(req.body, req.headers["stripe-signature"] as string, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    res.status(400).send("Bad signature");
    return;
  }
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const session = event.data.object;
    if (session.payment_status === "paid") {
      const payment = await prisma.payment.findUnique({ where: { stripeCheckoutSessionId: session.id } });
      if (payment) {
        await markOrderPaid(payment.orderId, {
          id: payment.id,
          stripePaymentIntentId: typeof session.payment_intent === "string" ? session.payment_intent : session.payment_intent?.id,
        });
      }
    }
  } else if (event.type === "checkout.session.expired" || event.type === "checkout.session.async_payment_failed") {
    await prisma.payment.updateMany({ where: { stripeCheckoutSessionId: event.data.object.id, status: "PENDING" }, data: { status: "FAILED" } });
  }
  res.json({ received: true });
});

app.use(express.json({ limit: "1mb" }));

// Photos : servies par Nginx en production, par Express en local
app.use("/uploads", express.static(env.UPLOADS_DIR, { maxAge: "30d", immutable: true }));

app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, db: "up", payment: env.PAYMENT_MODE });
  } catch {
    res.status(503).json({ ok: false, db: "down" });
  }
});

app.use("/api/admin", admin);
app.use("/api/account", account);
app.use("/api", shop);

app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});
app.use(errorHandler);

const server = app.listen(env.PORT, env.HOST, () => {
  console.log(`API prête sur http://localhost:${env.PORT} (paiement : ${env.PAYMENT_MODE})`);
});

// Arrêt propre (PM2 envoie SIGINT lors d'un redémarrage)
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => {
    server.close(() => prisma.$disconnect().finally(() => process.exit(0)));
  });
}
