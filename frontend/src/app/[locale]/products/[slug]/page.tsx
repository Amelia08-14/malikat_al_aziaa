import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import { getProduct } from "@/lib/api";
import { pick } from "@/lib/format";
import { ProductView } from "@/components/shop/ProductView";

type Params = Promise<{ locale: string; slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const product = await getProduct(slug);
  if (!product) return {};
  const title = pick(product, "name", locale);
  return {
    title,
    description: pick(product, "description", locale).slice(0, 160),
    openGraph: { title, images: product.images[0] ? [product.images[0].lg] : [] },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const product = await getProduct(slug);
  if (!product) notFound();
  return <ProductView product={product} />;
}
