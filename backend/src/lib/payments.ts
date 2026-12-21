// Paiement : Stripe Checkout (Apple Pay / Google Pay / carte) ou, sans clé
// Stripe, un paiement simulé pour tester tout le parcours en local / preview.
import Stripe from "stripe";
import { env } from "../env.js";
import { prisma } from "../db.js";
import { HttpError } from "./http.js";
import { markOrderPaid, markOrderRefunded } from "./orders.js";
import type { Order, OrderItem } from "../generated/prisma/client.js";

export const stripe = env.STRIPE_SECRET_KEY ? new Stripe(env.STRIPE_SECRET_KEY) : null;

const fils = (aed: number) => Math.round(aed * 100); // Stripe compte en centimes (fils)

export async function startPayment(order: Order & { items: OrderItem[] }) {
  const locale = order.locale === "ar" ? "ar" : "en";
  const base = `${env.PUBLIC_URL}/${locale}`;

  if (!stripe) {
    const payment = await prisma.payment.create({
      data: { orderId: order.id, provider: "mock", amount: order.total },
    });
    return { paymentId: payment.id, redirectUrl: `${base}/checkout/mock?order=${order.number}` };
  }

  // Une seule ligne au total TTC : remises et livraison déjà calculées chez nous.
  const session = await stripe.checkout.sessions.create({
    mode: "payment",
    customer_email: order.email,
    locale,
    // Le stock n'est pas réservé pendant le paiement : lien valable 30 min (minimum Stripe)
    // au lieu de 24 h, pour limiter les ventes d'articles épuisés entre-temps.
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "aed",
          unit_amount: fils(Number(order.total)),
          product_data: {
            name: `Malikat Al Azya — ${order.number}`,
            description: order.items.map((i) => `${i.nameEn} (${i.size}) ×${i.quantity}`).join(", ").slice(0, 400),
          },
        },
      },
    ],
    metadata: { orderId: String(order.id), orderNumber: order.number },
    payment_intent_data: { metadata: { orderId: String(order.id), orderNumber: order.number } },
    success_url: `${base}/checkout/success?order=${order.number}`,
    cancel_url: `${base}/checkout?cancelled=1`,
  });

  const payment = await prisma.payment.create({
    data: { orderId: order.id, provider: "stripe", amount: order.total, stripeCheckoutSessionId: session.id },
  });
  return { paymentId: payment.id, redirectUrl: session.url! };
}

/** Session payée → commande payée. Sans effet si elle ne l'est pas (encore). */
async function applySession(session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid") return;
  const payment = await prisma.payment.findUnique({ where: { stripeCheckoutSessionId: session.id } });
  if (!payment) return;
  const intent = session.payment_intent;
  const order = await markOrderPaid(payment.orderId, {
    id: payment.id,
    stripePaymentIntentId: typeof intent === "string" ? intent : intent?.id,
  });
  if (order.status === "CANCELLED") console.error(`[paiement] ${order.number} payée après annulation : à rembourser depuis l'admin`);
}

/** Événements envoyés par Stripe (signature déjà vérifiée). */
export async function handleStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await applySession(event.data.object);
      break;
    case "checkout.session.expired":
    case "checkout.session.async_payment_failed":
      await prisma.payment.updateMany({ where: { stripeCheckoutSessionId: event.data.object.id, status: "PENDING" }, data: { status: "FAILED" } });
      break;
    case "charge.refunded": {
      // Remboursement fait directement dans Stripe. Partiel : la commande ne change pas.
      const { refunded, payment_intent: intent, amount_refunded } = event.data.object;
      const id = typeof intent === "string" ? intent : intent?.id;
      const payment = id ? await prisma.payment.findUnique({ where: { stripePaymentIntentId: id } }) : null;
      if (!payment) break;
      if (refunded) await markOrderRefunded(payment.orderId, payment.id);
      else await prisma.payment.update({ where: { id: payment.id }, data: { refundedAmount: amount_refunded / 100 } });
      break;
    }
  }
}

/** Page de confirmation : demande directement à Stripe si le webhook n'est pas encore arrivé. */
export async function syncOrderPayment(orderId: number) {
  if (!stripe) return;
  const payment = await prisma.payment.findFirst({ where: { orderId, provider: "stripe", status: "PENDING" }, orderBy: { id: "desc" } });
  if (!payment?.stripeCheckoutSessionId) return;
  try {
    await applySession(await stripe.checkout.sessions.retrieve(payment.stripeCheckoutSessionId));
  } catch (e) {
    console.error("[paiement] vérification Stripe impossible :", (e as Error).message);
  }
}

/** Commande annulée avant paiement : le lien de paiement ne doit plus marcher. */
export async function closePendingPayments(orderId: number) {
  const pending = await prisma.payment.findMany({ where: { orderId, status: "PENDING" } });
  for (const p of pending) {
    // Si la cliente vient de payer, la commande passe à « payée » au lieu d'être annulée
    if (stripe && p.stripeCheckoutSessionId) {
      const session = await stripe.checkout.sessions.retrieve(p.stripeCheckoutSessionId);
      if (session.status === "complete") {
        await applySession(session);
        throw new HttpError(409, "This order has just been paid: refund it instead of cancelling");
      }
      if (session.status === "open") await stripe.checkout.sessions.expire(session.id);
    }
    await prisma.payment.update({ where: { id: p.id }, data: { status: "FAILED" } });
  }
}
