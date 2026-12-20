// Lecture de l'API côté serveur (pages de la boutique).
// Les données sont mises en cache et rafraîchies quand l'admin modifie un
// produit (tag "products") ou les paramètres (tag "settings").
import "server-only";
import type { Category, Product, PublicSettings, ShippingZone } from "./types";

const API_URL = process.env.API_URL ?? "http://localhost:4000";

async function get<T>(path: string, tags: string[], fallback?: T): Promise<T> {
  try {
    const res = await fetch(`${API_URL}/api${path}`, { next: { revalidate: 300, tags } });
    if (res.status === 404 && fallback !== undefined) return fallback;
    if (!res.ok) throw new Error(`API ${path} → ${res.status}`);
    return (await res.json()) as T;
  } catch (e) {
    if (fallback !== undefined) {
      console.error(e);
      return fallback;
    }
    throw e;
  }
}

export const getProducts = (query = "") => get<Product[]>(`/products${query}`, ["products"], []);
export const getProduct = (slug: string) => get<Product | null>(`/products/${encodeURIComponent(slug)}`, ["products"], null);
export const getCategories = () => get<Category[]>("/categories", ["products"], []);
export const getShippingZones = () => get<ShippingZone[]>("/shipping-zones", ["settings"], []);
export const getSettings = () =>
  get<PublicSettings>("/settings", ["settings"], {
    whatsapp: null,
    instagram: null,
    tiktok: null,
    snapchat: null,
    email: null,
    announcementAr: null,
    announcementEn: null,
    trn: null,
    paymentMode: "mock",
  });
