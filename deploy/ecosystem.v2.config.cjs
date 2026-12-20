// PM2 — V2 en preview sur le VPS. Ne touche pas à l'app « malikat » (site actuel).
// ⚠️ Ports à confirmer sur le VPS avant le premier déploiement : `ss -tlnp`
//    (3000 est pris par le site actuel). S'ils changent, mettre à jour aussi
//    deploy/nginx/preview.malikatalazya.com.conf et backend/.env (PORT).
const fs = require("node:fs");

const ROOT = "/var/www/malikat-v2";
const FRONT_PORT = 3100;
const API_PORT = 4100;

// Secrets du front (REVALIDATE_SECRET…) : fichier /var/www/malikat-v2/frontend.env
function readEnv(file) {
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(file, "utf8")
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith("#") && l.includes("="))
      .map((l) => {
        const i = l.indexOf("=");
        return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, "")];
      }),
  );
}

module.exports = {
  apps: [
    {
      name: "malikat-v2-front",
      script: "server.js",
      cwd: `${ROOT}/frontend`,
      env: {
        NODE_ENV: "production",
        PORT: FRONT_PORT,
        // "localhost" (pas 127.0.0.1) : le middleware de langue de Next rappelle le
        // serveur sur localhost ; le port n'est pas ouvert sur Internet.
        HOSTNAME: "localhost",
        API_URL: `http://127.0.0.1:${API_PORT}`,
        ...readEnv(`${ROOT}/frontend.env`),
      },
      autorestart: true,
      max_memory_restart: "512M",
    },
    {
      name: "malikat-v2-api",
      script: "dist/server.js",
      cwd: `${ROOT}/backend`, // lit backend/.env
      env: { NODE_ENV: "production" },
      autorestart: true,
      max_memory_restart: "384M",
    },
  ],
};
