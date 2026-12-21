// Lecture et contrôle des variables d'environnement (fichier backend/.env).
import "dotenv/config";
import { resolve } from "node:path";

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable d'environnement manquante : ${name} (voir backend/.env.example)`);
  return value;
}

const isProd = process.env.NODE_ENV === "production";

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? "development",
  isProd,
  PORT: Number(process.env.PORT ?? 4000),
  // Jamais ouvert sur Internet : Nginx et Next.js passent par la boucle locale.
  HOST: process.env.HOST ?? "127.0.0.1",
  DATABASE_URL: required("DATABASE_URL"),
  // Secret de signature des sessions (admin et clientes). Long et aléatoire.
  SESSION_SECRET: required("SESSION_SECRET"),
  // Adresse publique de la boutique (liens de retour Stripe, e-mails)
  PUBLIC_URL: (process.env.PUBLIC_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  // Front Next.js joignable depuis l'API, pour rafraîchir les pages après une modif admin
  FRONTEND_INTERNAL_URL: (process.env.FRONTEND_INTERNAL_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  REVALIDATE_SECRET: process.env.REVALIDATE_SECRET ?? "",
  // Dossier des photos (servi par Nginx en production sous /uploads)
  UPLOADS_DIR: resolve(process.env.UPLOADS_DIR ?? "uploads"),
  // Adresse publique de ce dossier (ex. "/test/uploads" si le site est dans /test)
  UPLOADS_URL: (process.env.UPLOADS_URL ?? "/uploads").replace(/\/$/, ""),
  // Paiement : "stripe" (clés requises) ou "mock" (paiement simulé pour les tests)
  PAYMENT_MODE: (process.env.STRIPE_SECRET_KEY ? "stripe" : "mock") as "stripe" | "mock",
  STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY ?? "",
  STRIPE_WEBHOOK_SECRET: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  CORS_ORIGINS: (process.env.CORS_ORIGINS ?? "http://localhost:3000").split(",").map((s) => s.trim()),
};
