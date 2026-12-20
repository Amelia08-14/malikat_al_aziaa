// Après une modification dans l'admin, on demande au front Next.js de
// régénérer les pages catalogue / produit (ISR à la demande).
import { env } from "../env.js";

export function revalidateShop(tags: string[] = ["products"]) {
  if (!env.REVALIDATE_SECRET) return;
  fetch(`${env.FRONTEND_INTERNAL_URL}/api/revalidate`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-revalidate-secret": env.REVALIDATE_SECRET },
    body: JSON.stringify({ tags }),
  }).catch((e) => console.warn("Revalidation du front impossible :", e.message));
}
