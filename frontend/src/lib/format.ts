// Formats d'affichage (prix en AED, champs bilingues).
export function formatPrice(amount: number, locale: string) {
  const n = new Intl.NumberFormat(locale === "ar" ? "ar-AE" : "en-AE", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
  return locale === "ar" ? `${n} د.إ` : `AED ${n}`;
}

/** Choisit le champ …Ar ou …En selon la langue (repli sur l'autre langue). */
export function pick(obj: object, field: string, locale: string): string {
  const o = obj as Record<string, unknown>;
  const ar = o[`${field}Ar`] as string | null | undefined;
  const en = o[`${field}En`] as string | null | undefined;
  return (locale === "ar" ? ar || en : en || ar) ?? "";
}

export const whatsappLink = (number: string | null | undefined, text?: string) =>
  number ? `https://wa.me/${number.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}` : null;

export function sizeLabel(v: { size: string; label: string | null }) {
  return v.label ?? v.size;
}
