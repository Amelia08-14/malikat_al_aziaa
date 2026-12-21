import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// API Express (en local : port 4000). En production, Nginx route /api et /uploads
// directement ; ces réécritures servent au développement local.
const API_URL = process.env.API_URL ?? "http://localhost:4000";

// Sous-dossier du site : "/test" pour la recette, vide en production.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  basePath,
  reactCompiler: true,
  output: "standalone",
  // Racine fixée : sinon un package-lock.json dans un dossier parent (cas du VPS)
  // déplace le contenu de .next/standalone.
  turbopack: { root: process.cwd() },
  outputFileTracingRoot: process.cwd(), // build autonome pour le VPS
  async rewrites() {
    return [
      { source: "/api/:path((?!revalidate$).*)", destination: `${API_URL}/api/:path` },
      { source: "/uploads/:path*", destination: `${API_URL}/uploads/:path*` },
    ];
  },
  async redirects() {
    return [
      // Ancienne chambre d'essayage → boutique (la popup taille est sur chaque produit)
      { source: "/fitting-room", destination: "/ar/shop", permanent: true },
      // Racine du site (ou du sous-dossier /test) → boutique en arabe
      { source: "/", destination: "/ar", permanent: false },
    ];
  },
};

export default createNextIntlPlugin()(nextConfig);
