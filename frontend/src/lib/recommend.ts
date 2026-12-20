// Taille conseillée pour un produit, à partir du profil (taille, poids).
import { calculateSize, type SizeChartRules } from "./sizeCalc";
import type { Product, Variant } from "./types";

export function recommendVariant(product: Product, fit: { heightCm: number; weightKg: number } | null): Variant | null {
  if (!fit || !product.sizeChart || !product.variants.length) return null;
  const size = calculateSize(fit.heightCm, fit.weightKg, product.sizeChart as SizeChartRules, product.variants.map((v) => v.size));
  return product.variants.find((v) => v.size === size) ?? null;
}

export const isValidFit = (h: number, w: number) => h >= 120 && h <= 230 && w >= 30 && w <= 250;
