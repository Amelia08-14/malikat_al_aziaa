"use client";
// Fiche produit, version épurée : grande photo, nom, prix, tailles,
// lien « اعرفي مقاسج » (popup) et un seul bouton d'action.
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronDown, Package, Ruler, Truck } from "lucide-react";
import { formatPrice, pick, sizeLabel, whatsappLink } from "@/lib/format";
import { recommendVariant } from "@/lib/recommend";
import type { Product, Variant } from "@/lib/types";
import { FitSheet } from "./FitSheet";
import { useShop } from "./ShopProvider";
import { WhatsAppIcon } from "./WhatsAppButton";

export function ProductView({ product }: { product: Product }) {
  const t = useTranslations("product");
  const tw = useTranslations("whatsapp");
  const locale = useLocale();
  const { fit, addToCart, setCartOpen, settings, showToast } = useShop();
  const recommended = recommendVariant(product, fit);
  const [picked, setSelected] = useState<Variant | null>(null);
  const [fitOpen, setFitOpen] = useState(false);
  const [needSize, setNeedSize] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const name = pick(product, "name", locale);
  const description = pick(product, "description", locale);
  const note = pick(product, "note", locale);
  const onSale = product.compareAtPrice != null && product.compareAtPrice > product.price;

  // Taille conseillée présélectionnée si elle est en stock
  const selected = picked ?? (recommended && recommended.stock > 0 ? recommended : null);

  // Le bouton WhatsApp remonte au-dessus de la barre collée en bas (mobile)
  useEffect(() => {
    document.body.classList.add("has-sticky-bar");
    return () => document.body.classList.remove("has-sticky-bar");
  }, []);

  function add(variant: Variant | null) {
    if (!variant) {
      setNeedSize(true);
      document.getElementById("sizes")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    addToCart({
      variantId: variant.id,
      slug: product.slug,
      code: product.code,
      nameAr: product.nameAr,
      nameEn: product.nameEn,
      size: sizeLabel(variant),
      price: product.price,
      image: product.images[0]?.sm ?? null,
      maxStock: variant.stock,
    });
    setFitOpen(false);
    showToast(t("added"));
    setCartOpen(true);
  }

  const wa = whatsappLink(settings.whatsapp, `${tw("message")} — ${name} (${product.code})`);
  const images = product.images;

  return (
    <div className="mx-auto max-w-6xl pb-32 md:px-6 md:pb-20 md:pt-10">
      <div className="grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-14">
        {/* Photos : on glisse sur mobile, vignettes sous la photo sur ordinateur */}
        <div>
          <div
            className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto md:hidden"
            onScroll={(e) => {
              const el = e.currentTarget;
              setActiveImage(Math.round(Math.abs(el.scrollLeft) / el.clientWidth));
            }}
          >
            {images.map((img) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={img.id} src={img.md} srcSet={`${img.md} 800w, ${img.lg} 1600w`} sizes="100vw" alt={name} className="aspect-[4/5] w-full shrink-0 snap-center bg-sand object-cover" />
            ))}
            {!images.length && <div className="aspect-[4/5] w-full bg-sand" />}
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex justify-center gap-1.5 md:hidden">
              {images.map((img, i) => (
                <span key={img.id} className={`h-1 rounded-full transition-all ${i === activeImage ? "w-6 bg-plum" : "w-2 bg-line"}`} />
              ))}
            </div>
          )}

          <div className="hidden md:block">
            <div className="overflow-hidden rounded-[2rem] bg-sand">
              {images[activeImage] ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={images[activeImage].lg} alt={name} className="aspect-[4/5] w-full object-cover" />
              ) : (
                <div className="aspect-[4/5]" />
              )}
            </div>
            {images.length > 1 && (
              <div className="mt-4 flex gap-3">
                {images.map((img, i) => (
                  <button key={img.id} onClick={() => setActiveImage(i)} className={`w-20 overflow-hidden rounded-xl transition ${i === activeImage ? "ring-2 ring-plum ring-offset-2 ring-offset-ivory" : "opacity-60 hover:opacity-100"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.sm} alt="" className="aspect-[4/5] w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-5 pt-6 md:sticky md:top-28 md:self-start md:px-0 md:pt-6">
          <h1 className="font-display text-3xl leading-tight md:text-[2.75rem]">{name}</h1>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="text-xl font-semibold">{formatPrice(product.price, locale)}</span>
            {onSale && <span className="text-plum-soft/70 line-through">{formatPrice(product.compareAtPrice!, locale)}</span>}
          </div>

          {/* Tailles */}
          <div id="sizes" className="mt-8 border-t border-line pt-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold">
                {t("chooseSize")}
                {needSize && !selected && <span className="ms-2 text-rose">— {t("selectSizeFirst")}</span>}
              </span>
              <button onClick={() => setFitOpen(true)} className="flex items-center gap-1.5 text-sm font-semibold text-rose underline-offset-4 hover:underline">
                <Ruler className="size-4" />
                {t("findMySize")}
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((v) => {
                const out = v.stock <= 0;
                const active = selected?.id === v.id;
                return (
                  <button
                    key={v.id}
                    disabled={out}
                    onClick={() => {
                      setSelected(v);
                      setNeedSize(false);
                    }}
                    className={`h-12 min-w-14 rounded-full border px-4 text-sm font-semibold transition ${
                      active ? "border-plum bg-plum text-white" : out ? "cursor-not-allowed border-line text-plum-soft/40 line-through" : "border-line bg-white hover:border-plum"
                    }`}
                  >
                    {sizeLabel(v)}
                  </button>
                );
              })}
            </div>
            {recommended && (
              <p className="mt-3 text-sm text-plum-soft">
                {t("recommended")}: <b className="text-rose">{sizeLabel(recommended)}</b>
              </p>
            )}
            {selected && selected.stock > 0 && selected.stock <= 3 && <p className="mt-2 text-sm text-rose">{t("onlyLeft", { count: selected.stock })}</p>}
            {note && <p className="mt-2 text-xs text-plum-soft">{note}</p>}
          </div>

          <button className="btn-primary mt-8 hidden w-full py-4 text-base md:flex" disabled={!product.inStock} onClick={() => add(selected)}>
            {product.inStock ? (selected ? t("addSize", { size: sizeLabel(selected) }) : t("addToCart")) : t("soldOut")}
          </button>

          <ul className="mt-6 space-y-2.5 text-sm text-plum-soft">
            <li className="flex items-center gap-2.5"><Package className="size-4 shrink-0 text-rose" />{t("discreet")}</li>
            <li className="flex items-center gap-2.5"><Truck className="size-4 shrink-0 text-rose" />{t("delivery")}</li>
          </ul>

          {description && (
            <details className="group mt-8 border-t border-line pt-5" open>
              <summary className="flex cursor-pointer list-none items-center justify-between font-semibold">
                {t("description")}
                <ChevronDown className="size-4 transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 whitespace-pre-line leading-relaxed text-plum-soft">{description}</p>
            </details>
          )}

          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-6 flex items-center gap-2 border-t border-line pt-5 text-sm font-semibold text-plum hover:text-[#1a9e4b]">
              <WhatsAppIcon className="size-4 text-[#25d366]" />
              {t("whatsappAsk")}
            </a>
          )}
        </div>
      </div>

      {/* Barre « ajouter au panier » collée en bas (mobile) */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-ivory/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur md:hidden">
        <button className="btn-primary w-full py-3.5" disabled={!product.inStock} onClick={() => (selected ? add(selected) : setFitOpen(true))}>
          {!product.inStock ? t("soldOut") : selected ? `${t("addSize", { size: sizeLabel(selected) })} · ${formatPrice(product.price, locale)}` : t("findMySize")}
        </button>
      </div>

      <FitSheet product={product} open={fitOpen} onClose={() => setFitOpen(false)} onAdd={add} />
    </div>
  );
}
