// Paiement : Stripe Checkout (Apple Pay / Google Pay / carte) ou, sans clé
// Stripe, un paiement simulé pour tester tout le parcours en local / preview.
import Stripe from "stripe";
import { env } from "../env.js";
import { prisma } from "../db.js";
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
    locale: locale === "ar" ? "auto" : "en",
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
