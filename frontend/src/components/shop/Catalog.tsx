"use client";
// Catalogue avec filtres : catégorie, taille, prix, disponibilité, « متوفر بمقاسي ».
// Filtres dans un panneau qui monte du bas sur mobile, colonne à part sur ordinateur.
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { SlidersHorizontal } from "lucide-react";
import { ALL_SIZES } from "@/lib/sizeCalc";
import { pick } from "@/lib/format";
import { recommendVariant } from "@/lib/recommend";
import type { Category, Product } from "@/lib/types";
import { ProductCard } from "./ProductCard";
import { Sheet } from "./Sheet";
import { useShop } from "./ShopProvider";

type Sort = "featured" | "new" | "price_asc" | "price_desc";

interface Filters {
  category: string | null;
  sizes: string[];
  min: string;
  max: string;
  inStock: boolean;
  mySize: boolean;
}

const EMPTY: Filters = { category: null, sizes: [], min: "", max: "", inStock: false, mySize: false };

export function Catalog({ products, categories, initialCategory }: { products: Product[]; categories: Category[]; initialCategory?: string }) {
  const t = useTranslations("shop");
  const locale = useLocale();
  const { fit } = useShop();
  const [filters, setFilters] = useState<Filters>({ ...EMPTY, category: initialCategory ?? null });
  const [sort, setSort] = useState<Sort>("featured");
  const [sheetOpen, setSheetOpen] = useState(false);

  const sizesInCatalog = useMemo(() => ALL_SIZES.filter((s) => products.some((p) => p.variants.some((v) => v.size === s))), [products]);

  const results = useMemo(() => {
    const min = Number(filters.min) || 0;
    const max = Number(filters.max) || Infinity;
    const list = products.filter((p) => {
      if (filters.category && p.category.slug !== filters.category) return false;
      if (p.price < min || p.price > max) return false;
      if (filters.inStock && !p.inStock) return false;
      if (filters.sizes.length && !p.variants.some((v) => filters.sizes.includes(v.size) && (!filters.inStock || v.stock > 0))) return false;
      if (filters.mySize) {
        const mine = recommendVariant(p, fit);
        if (!mine || mine.stock <= 0) return false;
      }
      return true;
    });
    const sorted = [...list];
    if (sort === "price_asc") sorted.sort((a, b) => a.price - b.price);
    if (sort === "price_desc") sorted.sort((a, b) => b.price - a.price);
    if (sort === "new") sorted.sort((a, b) => b.id - a.id);
    return sorted;
  }, [products, filters, sort, fit]);

  const toggleSize = (s: string) =>
    setFilters((f) => ({ ...f, sizes: f.sizes.includes(s) ? f.sizes.filter((x) => x !== s) : [...f.sizes, s] }));

  const activeCount =
    (filters.category ? 1 : 0) + filters.sizes.length + (filters.min || filters.max ? 1 : 0) + (filters.inStock ? 1 : 0) + (filters.mySize ? 1 : 0);

  const panel = (
    <div className="space-y-7">
      <section>
        <h3 className="mb-3 font-semibold">{t("availability")}</h3>
        <label className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-4 ${filters.mySize ? "border-rose bg-blush-light" : "border-line bg-white"} ${!fit ? "opacity-60" : ""}`}>
          <span>
            <span className="block font-bold text-rose">{t("mySizeOnly")}</span>
            {!fit && <span className="text-xs text-plum-soft">{t("mySizeHint")}</span>}
          </span>
          <input type="checkbox" className="size-5 accent-rose" disabled={!fit} checked={filters.mySize} onChange={(e) => setFilters((f) => ({ ...f, mySize: e.target.checked }))} />
        </label>
        <label className="mt-3 flex cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-5 accent-rose" checked={filters.inStock} onChange={(e) => setFilters((f) => ({ ...f, inStock: e.target.checked }))} />
          <span>{t("inStockOnly")}</span>
        </label>
      </section>

      {categories.length > 1 && (
        <section>
          <h3 className="mb-3 font-semibold">{t("category")}</h3>
          <div className="flex flex-wrap gap-2">
            <button className={`chip ${!filters.category ? "chip-active" : ""}`} onClick={() => setFilters((f) => ({ ...f, category: null }))}>{t("all")}</button>
            {categories.map((c) => (
              <button key={c.id} className={`chip ${filters.category === c.slug ? "chip-active" : ""}`} onClick={() => setFilters((f) => ({ ...f, category: c.slug }))}>
                {pick(c, "name", locale)}
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h3 className="mb-3 font-semibold">{t("size")}</h3>
        <div className="flex flex-wrap gap-2">
          {sizesInCatalog.map((s) => (
            <button key={s} className={`chip ${filters.sizes.includes(s) ? "chip-active" : ""}`} onClick={() => toggleSize(s)}>{s}</button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-3 font-semibold">{t("price")}</h3>
        <div className="flex items-center gap-2">
          <input className="field" inputMode="numeric" placeholder={t("min")} value={filters.min} onChange={(e) => setFilters((f) => ({ ...f, min: e.target.value.replace(/\D/g, "") }))} />
          <span className="text-plum-soft">—</span>
          <input className="field" inputMode="numeric" placeholder={t("max")} value={filters.max} onChange={(e) => setFilters((f) => ({ ...f, max: e.target.value.replace(/\D/g, "") }))} />
        </div>
      </section>

      {activeCount > 0 && (
        <button className="text-sm font-semibold text-rose underline" onClick={() => setFilters(EMPTY)}>{t("reset")}</button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-6xl px-4 pt-10 md:px-6 md:pt-16">
      <div className="mb-8 text-center">
        <h1 className="font-display text-4xl md:text-5xl">{t("title")}</h1>
        <p className="mt-2 text-sm text-plum-soft">{t("count", { count: results.length })}</p>
      </div>

      {/* Barre d'outils : « mon taille » en accès direct, filtres, tri */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 border-y border-line py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button className="flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold hover:bg-sand" onClick={() => setSheetOpen(true)}>
            <SlidersHorizontal className="size-4" strokeWidth={1.5} />
            {t("filters")}
            {activeCount > 0 && <span className="grid size-5 place-items-center rounded-full bg-rose text-[11px] text-white">{activeCount}</span>}
          </button>
          {fit && (
            <button
              onClick={() => setFilters((f) => ({ ...f, mySize: !f.mySize }))}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition ${filters.mySize ? "border-rose bg-rose text-white" : "border-line text-rose hover:border-rose"}`}
            >
              {t("mySizeOnly")}
            </button>
          )}
        </div>
        <select className="rounded-full border-0 bg-transparent py-2 text-sm font-semibold outline-none" value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label={t("sort")}>
          <option value="featured">{t("sortFeatured")}</option>
          <option value="new">{t("sortNew")}</option>
          <option value="price_asc">{t("sortPriceAsc")}</option>
          <option value="price_desc">{t("sortPriceDesc")}</option>
        </select>
      </div>

      {results.length ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-4">
          {results.map((p, i) => (
            <ProductCard key={p.id} product={p} priority={i < 4} />
          ))}
        </div>
      ) : (
        <div className="py-20 text-center text-plum-soft">
          <p>{t("empty")}</p>
          {activeCount > 0 && <button className="btn-outline mt-5" onClick={() => setFilters(EMPTY)}>{t("reset")}</button>}
        </div>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={t("filters")}
        footer={<button className="btn-primary w-full py-4" onClick={() => setSheetOpen(false)}>{t("apply")} ({results.length})</button>}
      >
        {panel}
      </Sheet>
    </div>
  );
}
