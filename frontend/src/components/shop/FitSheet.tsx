"use client";
// Popup « اعرفي مقاسج » : taille + poids → taille conseillée pour CE produit,
// tableau des mesures, et ajout direct au panier dans cette taille.
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Ruler } from "lucide-react";
import { isValidFit, recommendVariant } from "@/lib/recommend";
import { pick, sizeLabel } from "@/lib/format";
import type { Product, Variant } from "@/lib/types";
import { Sheet } from "./Sheet";
import { useShop } from "./ShopProvider";

interface Props {
  product: Product;
  open: boolean;
  onClose: () => void;
  onAdd: (variant: Variant) => void;
}

export function FitSheet({ product, open, onClose, onAdd }: Props) {
  const t = useTranslations("fit");
  const tp = useTranslations("product");
  const locale = useLocale();
  const { fit, saveFit } = useShop();
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState(!fit);

  // À chaque ouverture : champs pré-remplis si elle a déjà donné sa taille et son poids
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setHeight(fit ? String(fit.heightCm) : "");
      setWeight(fit ? String(fit.weightKg) : "");
      setEditing(!fit);
    }
  }

  const result = !editing ? recommendVariant(product, fit) : null;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const h = Math.round(Number(height));
    const w = Math.round(Number(weight));
    if (!isValidFit(h, w)) return setError(true);
    setError(false);
    saveFit({ heightCm: h, weightKg: w });
    setEditing(false);
  }

  const defs = product.measurementDefs ?? [];

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={
        <span className="flex items-center gap-2">
          <Ruler className="size-5 text-rose" /> {t("title")}
        </span>
      }
      footer={
        result && (
          <button
            className="btn-primary w-full py-4 text-base"
            disabled={result.stock <= 0}
            onClick={() => onAdd(result)}
          >
            {result.stock > 0 ? tp("addSize", { size: sizeLabel(result) }) : t("unavailable")}
          </button>
        )
      }
    >
      {editing ? (
        <form onSubmit={submit} className="space-y-4 pt-1">
          <p className="text-sm text-plum-soft">{t("subtitle")}</p>
          <div className="grid grid-cols-2 gap-3">
            <label>
              <span className="label">{t("height")}</span>
              <input className="field text-center text-lg font-bold" inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value)} placeholder="160" autoFocus />
            </label>
            <label>
              <span className="label">{t("weight")}</span>
              <input className="field text-center text-lg font-bold" inputMode="numeric" value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="65" />
            </label>
          </div>
          {error && <p className="text-sm font-semibold text-rose">{t("invalid")}</p>}
          <button className="btn-primary w-full py-4 text-base">{t("calculate")}</button>
        </form>
      ) : (
        <div className="space-y-5 pt-1">
          <div className="flex items-center justify-between rounded-2xl bg-white px-4 py-3 text-sm">
            <span className="text-plum-soft">{t("myProfile", { height: fit!.heightCm, weight: fit!.weightKg })}</span>
            <button className="font-bold text-rose" onClick={() => setEditing(true)}>{t("edit")}</button>
          </div>

          {result && (
            <div className="rounded-3xl bg-gradient-to-br from-blush-light to-white p-6 text-center">
              <p className="text-sm font-semibold text-plum-soft">{t("result")}</p>
              <p className="mt-1 font-display text-6xl text-rose">{sizeLabel(result)}</p>
              {result.sizeNumber && <p className="mt-1 text-sm text-plum-soft">({result.sizeNumber})</p>}
              {result.stock <= 0 && <p className="mt-3 text-sm font-semibold text-plum">{t("unavailable")}</p>}
            </div>
          )}

          {defs.length > 0 && (
            <div>
              <h4 className="mb-2 font-semibold">{tp("measurements")}</h4>
              <div className="overflow-x-auto rounded-2xl bg-white">
                <table className="w-full text-center text-sm">
                  <thead>
                    <tr className="border-b border-line text-plum-soft">
                      <th className="px-3 py-2.5 font-semibold">{tp("sizeCol")}</th>
                      {defs.map((d) => (
                        <th key={d.key} className="px-3 py-2.5 font-semibold">{pick(d, "label", locale)}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {product.variants.map((v) => (
                      <tr key={v.id} className={`border-b border-line/60 last:border-0 ${result?.id === v.id ? "bg-blush-light font-bold text-rose" : ""}`}>
                        <td className="px-3 py-2.5 font-bold">{sizeLabel(v)}</td>
                        {defs.map((d) => (
                          <td key={d.key} className="px-3 py-2.5">{v.measurements?.[d.key] ?? "—"}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <p className="text-center text-xs text-plum-soft">{t("remembered")}</p>
        </div>
      )}
    </Sheet>
  );
}
