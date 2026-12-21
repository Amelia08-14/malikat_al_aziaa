// Branche Stripe : demande la clé secrète (saisie masquée), la vérifie, crée le
// webhook chez Stripe et enregistre les deux clés dans backend/.env.
//   npm run stripe:setup            activer / changer de clé
//   npm run stripe:setup -- --off   revenir au paiement simulé
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import Stripe from "stripe";
import "dotenv/config";

const ENV_FILE = process.env.ENV_FILE ?? ".env";
const EVENTS = [
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "checkout.session.expired",
  "charge.refunded",
] as const;

function save(values: Record<string, string>) {
  let text = readFileSync(ENV_FILE, "utf8");
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}="${value}"`;
    const re = new RegExp(`^${key}=.*$`, "m");
    text = re.test(text) ? text.replace(re, () => line) : `${text.trimEnd()}\n${line}\n`;
  }
  writeFileSync(ENV_FILE, text);
  chmodSync(ENV_FILE, 0o600);
}

function askHidden(question: string) {
  return new Promise<string>((resolve) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer.trim());
    });
    // Rien ne s'affiche pendant la saisie
    (rl as unknown as { _writeToOutput: () => void })._writeToOutput = () => undefined;
  });
}

const stop = (message: string): never => {
  console.error(`✗ ${message}\nRien n'a été modifié.`);
  process.exit(1);
};

if (process.argv.includes("--off")) {
  save({ STRIPE_SECRET_KEY: "", STRIPE_WEBHOOK_SECRET: "" });
  console.log("✓ Paiement simulé réactivé. Redémarrer l'API.");
  process.exit(0);
}

const publicUrl = (process.env.PUBLIC_URL ?? "").replace(/\/$/, "");
if (!publicUrl.startsWith("https://")) stop(`PUBLIC_URL doit être une adresse https (actuellement « ${publicUrl} »)`);

const key = await askHidden("Clé secrète Stripe (sk_test_… ; rien ne s'affiche) : ");
if (!/^sk_(test|live)_\w+$/.test(key)) stop("Ce n'est pas une clé secrète Stripe (elle commence par sk_test_ ou sk_live_)");
const live = key.startsWith("sk_live_");
if (live && /\/test$/.test(publicUrl)) stop("Clé réelle refusée sur la version de test : utiliser sk_test_…");

const stripe = new Stripe(key);
const url = `${publicUrl}/api/webhooks/stripe`;
try {
  // Le secret d'un webhook n'est donné qu'à sa création : on remplace l'ancien.
  const existing = (await stripe.webhookEndpoints.list({ limit: 100 })).data.filter((w) => w.url === url);
  const hook = await stripe.webhookEndpoints.create({ url, enabled_events: [...EVENTS], description: "Malikat Al Azya V2" });
  save({ STRIPE_SECRET_KEY: key, STRIPE_WEBHOOK_SECRET: hook.secret! });
  for (const w of existing) await stripe.webhookEndpoints.del(w.id);
} catch (e) {
  stop(`Stripe a répondu : ${(e as Error).message}`);
}
console.log(`✓ Stripe activé en mode ${live ? "RÉEL : les cartes seront débitées" : "test"}`);
console.log(`✓ Webhook : ${url}\nRedémarrer l'API pour prendre en compte les clés.`);
