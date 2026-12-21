"use client";
// Calcul de taille jouable sur la page d'accueil : deux curseurs, et la taille
// conseillée change en direct sur trois modèles (chacun a son propre tableau).
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { pick, sizeLabel } from "@/lib/format";
import { recommendVariant } from "@/lib/recommend";
import type { Product } from "@/lib/types";
import { useShop, type FitProfile } from "./ShopProvider";

export function HomeFit({ products }: { products: Product[] }) {
  const t = useTranslations("home");
  const tf = useTranslations("fit");
  const locale = useLocale();
  const { fit, saveFit } = useShop();
  const [picked, setPicked] = useState<FitProfile | null>(null);
  const value = picked ?? fit ?? { heightCm: 162, weightKg: 68 };

  const sliders = [
    { key: "heightCm", label: t("height"), unit: t("cm"), min: 140, max: 190 },
    { key: "weightKg", label: t("weight"), unit: t("kg"), min: 40, max: 130 },
  ] as const;

  return (
    <section id="fit" className="scroll-mt-20 bg-blush-light">
      <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:grid-cols-[5fr_7fr] md:items-center md:gap-16 md:py-28">
        <div>
          <h2 className="text-balance font-display text-4xl leading-[1.2] md:text-5xl">{t("fitTitle")}</h2>
          <p className="mt-4 max-w-md leading-relaxed text-plum-soft">{t("fitText")}</p>

          <div className="mt-10 space-y-6">
            {sliders.map((s) => (
              <label key={s.key} className="block">
                <span className="flex items-baseline justify-between">
                  <span className="font-semibold">{s.label}</span>
                  <span className="flex items-baseline gap-1.5">
                    <span className="font-display text-4xl tabular-nums text-berry">{value[s.key]}</span>
                    <span className="text-sm text-plum-soft">{s.unit}</span>
                  </span>
                </span>
                <input
                  type="range"
                  className="fit-range"
                  min={Math.min(s.min, value[s.key])}
                  max={Math.max(s.max, value[s.key])}
                  value={value[s.key]}
                  onChange={(e) => setPicked({ ...value, [s.key]: Number(e.target.value) })}
                />
              </label>
            ))}
          </div>

          <Link href="/shop" onClick={() => saveFit(value)} className="btn mt-8 w-full bg-berry px-8 py-4 text-base text-white hover:bg-plum sm:w-auto">
            {t("fitCta")}
          </Link>
        </div>

        <ul className="grid grid-cols-3 gap-2 sm:gap-4">
          {products.map((p) => {
            const variant = recommendVariant(p, value);
            return (
              <li key={p.id}>
                <Link href={`/products/${p.slug}`} onClick={() => saveFit(value)} className="group block overflow-hidden rounded-2xl bg-white sm:rounded-3xl">
                  <span className="block aspect-[3/4] overflow-hidden">
                    {p.images[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0].md} alt="" loading="lazy" className="size-full object-cover transition duration-700 group-hover:scale-105" />
                    )}
                  </span>
                  <span className="block bg-berry px-2 pb-4 pt-3 text-center text-white">
                    <span className="block truncate text-xs text-white/85 sm:text-sm">{pick(p, "name", locale)}</span>
                    <span className="mt-1 block whitespace-nowrap font-display text-3xl leading-tight sm:text-5xl" aria-live="polite">
                      {variant ? sizeLabel(variant) : "—"}
                    </span>
                    <span className="mt-1 hidden text-xs text-white/85 sm:block">{tf("result")}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
