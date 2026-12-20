"use client";
// Carte produit épurée : photo, nom, prix. La taille conseillée s'affiche
// discrètement sous le prix quand la cliente a donné sa taille et son poids.
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { formatPrice, pick, sizeLabel } from "@/lib/format";
import { recommendVariant } from "@/lib/recommend";
import type { Product } from "@/lib/types";
import { useShop } from "./ShopProvider";

export function ProductCard({ product, priority = false }: { product: Product; priority?: boolean }) {
  const t = useTranslations("shop");
  const locale = useLocale();
  const { fit } = useShop();
  const img = product.images[0];
  const second = product.images[1];
  const mine = recommendVariant(product, fit);
  const onSale = product.compareAtPrice != null && product.compareAtPrice > product.price;

  return (
    <Link href={`/products/${product.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-sand">
        {img ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={img.md}
              srcSet={`${img.sm} 400w, ${img.md} 800w`}
              sizes="(min-width: 1024px) 25vw, 50vw"
              alt={pick(product, "name", locale)}
              loading={priority ? "eager" : "lazy"}
              className={`size-full object-cover transition duration-700 group-hover:scale-[1.04] ${!product.inStock ? "opacity-50" : ""}`}
            />
            {second && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={second.md} alt="" loading="lazy" className="absolute inset-0 size-full object-cover opacity-0 transition duration-700 group-hover:opacity-100" />
            )}
          </>
        ) : null}
        {!product.inStock && (
          <span className="absolute inset-x-0 bottom-3 mx-auto w-fit rounded-full bg-white/90 px-3 py-1 text-[11px] font-semibold text-plum">{t("soldOut")}</span>
        )}
      </div>
      <div className="pt-3 text-center">
        <h3 className="line-clamp-1 text-[15px] text-plum">{pick(product, "name", locale)}</h3>
        <div className="mt-1 flex items-baseline justify-center gap-2 text-sm">
          <span className="font-semibold text-plum">{formatPrice(product.price, locale)}</span>
          {onSale && <span className="text-plum-soft/70 line-through">{formatPrice(product.compareAtPrice!, locale)}</span>}
        </div>
        {mine && <p className="mt-1 text-xs font-semibold text-rose">{t("yourSize", { size: sizeLabel(mine) })}</p>}
      </div>
    </Link>
  );
}
