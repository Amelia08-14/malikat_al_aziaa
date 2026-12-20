// Types des données renvoyées par l'API (backend/src/routes/shop.ts)
import type { SizeChartRules, SizeName } from "./sizeCalc";

export interface MeasurementDef { key: string; labelAr: string; labelEn: string }

export interface Variant {
  id: number;
  size: SizeName;
  sizeNumber: string | null;
  label: string | null;
  stock: number;
  measurements: Record<string, number> | null;
}

export interface ProductImage { id: number; sm: string; md: string; lg: string; altAr: string | null; altEn: string | null }

export interface Product {
  id: number;
  slug: string;
  code: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  noteAr: string | null;
  noteEn: string | null;
  price: number;
  compareAtPrice: number | null;
  isFeatured: boolean;
  category: { id: number; slug: string; nameAr: string; nameEn: string };
  measurementDefs: MeasurementDef[];
  sizeChart: (SizeChartRules & { code: string }) | null;
  images: ProductImage[];
  variants: Variant[];
  inStock: boolean;
}

export interface Category { id: number; slug: string; nameAr: string; nameEn: string }

export interface ShippingZone {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
  fee: number;
  freeAbove: number | null;
  etaDaysMin: number;
  etaDaysMax: number;
}

export interface PublicSettings {
  whatsapp: string | null;
  instagram: string | null;
  tiktok: string | null;
  snapchat: string | null;
  email: string | null;
  announcementAr: string | null;
  announcementEn: string | null;
  trn: string | null;
  paymentMode: "stripe" | "mock";
}

export type OrderStatus = "NEW" | "PAID" | "PREPARING" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "REFUNDED";

export interface PublicOrder {
  number: string;
  status: OrderStatus;
  createdAt: string;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  trackingNumber: string | null;
  fullName: string;
  emirate: string;
  area: string;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  vatAmount: number;
  items: Array<{ nameAr: string; nameEn: string; size: string; quantity: number; unitPrice: number; lineTotal: number }>;
}

export interface Quote {
  lines: Array<{
    variantId: number;
    slug: string;
    code: string;
    nameAr: string;
    nameEn: string;
    size: string;
    label: string | null;
    sizeNumber: string | null;
    image: string | null;
    unitPrice: number;
    quantity: number;
    stock: number;
    lineTotal: number;
  }>;
  problems: Array<{ variantId: number; code: "UNAVAILABLE" | "STOCK"; available: number }>;
  subtotal: number;
  discount: number;
  promo: { id: number; code: string } | null;
  promoError: string | null;
  shippingFee: number;
  zone: { id: number; code: string; nameAr: string; nameEn: string } | null;
  total: number;
  vatAmount: number;
}
