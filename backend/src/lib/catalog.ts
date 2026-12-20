// Mise en forme des produits pour la boutique (JSON public).
import { prisma } from "../db.js";
import { env } from "../env.js";
import type { Prisma } from "../generated/prisma/client.js";

export const productInclude = {
  category: true,
  sizeChart: true,
  images: { orderBy: { sortOrder: "asc" } },
  variants: { where: { isActive: true }, orderBy: { sortOrder: "asc" } },
} satisfies Prisma.ProductInclude;

type ProductWithAll = Prisma.ProductGetPayload<{ include: typeof productInclude }>;

export const money = (d: Prisma.Decimal | number | null | undefined) => (d == null ? null : Number(d));

export function imageUrls(path: string) {
  return {
    sm: `${env.UPLOADS_URL}/products/${path}-400.webp`,
    md: `${env.UPLOADS_URL}/products/${path}-800.webp`,
    lg: `${env.UPLOADS_URL}/products/${path}-1600.webp`,
  };
}

export function toPublicProduct(p: ProductWithAll) {
  return {
    id: p.id,
    slug: p.slug,
    code: p.code,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    descriptionAr: p.descriptionAr,
    descriptionEn: p.descriptionEn,
    noteAr: p.noteAr,
    noteEn: p.noteEn,
    price: money(p.price)!,
    compareAtPrice: money(p.compareAtPrice),
    isFeatured: p.isFeatured,
    category: { id: p.category.id, slug: p.category.slug, nameAr: p.category.nameAr, nameEn: p.category.nameEn },
    measurementDefs: p.measurementDefs,
    sizeChart: p.sizeChart
      ? {
          code: p.sizeChart.code,
          method: p.sizeChart.method,
          heightRanges: p.sizeChart.heightRanges,
          upwardRules: p.sizeChart.upwardRules,
          downwardRules: p.sizeChart.downwardRules,
          weightThresholds: p.sizeChart.weightThresholds,
        }
      : null,
    images: p.images.map((i) => ({ id: i.id, altAr: i.altAr, altEn: i.altEn, ...imageUrls(i.path) })),
    variants: p.variants.map((v) => ({
      id: v.id,
      size: v.size,
      sizeNumber: v.sizeNumber,
      label: v.label,
      stock: v.stock,
      measurements: v.measurements,
    })),
    inStock: p.variants.some((v) => v.stock > 0),
  };
}

export async function getSettings(): Promise<Record<string, unknown>> {
  const rows = await prisma.setting.findMany();
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

// Paramètres visibles par la boutique
export const PUBLIC_SETTING_KEYS = [
  "whatsapp",
  "instagram",
  "tiktok",
  "snapchat",
  "email",
  "announcementAr",
  "announcementEn",
  "trn",
] as const;
