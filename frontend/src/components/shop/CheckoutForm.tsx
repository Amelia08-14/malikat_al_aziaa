"use client";
// Paiement : coordonnées, adresse (émirat + quartier, pas de code postal),
// code promo et récapitulatif calculé par l'API (prix TTC, TVA 5 % incluse).
import { useEffect, useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Lock, Package } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/client";
import { formatPrice, pick } from "@/lib/format";
import type { Quote, ShippingZone } from "@/lib/types";
import { useShop } from "./ShopProvider";

interface Form {
  email: string;
  phone: string;
  fullName: string;
  shippingZoneId: string;
  area: string;
  street: string;
  building: string;
  apartment: string;
  landmark: string;
  customerNote: string;
  saveAddress: boolean;
}

export function CheckoutForm() {
  const t = useTranslations("checkout");
  const tc = useTranslations("cart");
  const locale = useLocale();
  const params = useSearchParams();
  const { cart, customer } = useShop();
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [quoteState, setQuote] = useState<Quote | null>(null);
  const [promoInput, setPromoInput] = useState("");
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(params.get("cancelled") ? t("cancelled") : null);
  const [phoneError, setPhoneError] = useState(false);
  const [form, setForm] = useState<Form>({
    email: "",
    phone: "",
    fullName: "",
    shippingZoneId: "",
    area: "",
    street: "",
    building: "",
    apartment: "",
    landmark: "",
    customerNote: "",
    saveAddress: true,
  });

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value }));

  useEffect(() => {
    api<ShippingZone[]>("/shipping-zones").then(setZones).catch(() => undefined);
  }, []);

  // Pré-remplissage pour une cliente connectée (dernière adresse enregistrée)
  const [prefilledFor, setPrefilledFor] = useState<number | null>(null);
  if (customer && prefilledFor !== customer.id) {
    setPrefilledFor(customer.id);
    setForm((f) => ({
      ...f,
      email: f.email || customer.email,
      phone: f.phone || customer.phone || "",
      fullName: f.fullName || [customer.firstName, customer.lastName].filter(Boolean).join(" "),
    }));
  }

  useEffect(() => {
    if (!customer) return;
    api<Array<{ fullName: string; phone: string; shippingZoneId: number; area: string; street: string | null; building: string | null; apartment: string | null; landmark: string | null }>>("/account/addresses")
      .then((list) => {
        const a = list[0];
        if (!a) return;
        setForm((f) => ({
          ...f,
          fullName: f.fullName || a.fullName,
          phone: f.phone || a.phone,
          shippingZoneId: f.shippingZoneId || String(a.shippingZoneId),
          area: f.area || a.area,
          street: f.street || a.street || "",
          building: f.building || a.building || "",
          apartment: f.apartment || a.apartment || "",
          landmark: f.landmark || a.landmark || "",
          saveAddress: false,
        }));
      })
      .catch(() => undefined);
  }, [customer]);

  const items = useMemo(() => cart.map((i) => ({ variantId: i.variantId, quantity: i.quantity })), [cart]);

  // Recalcul des totaux à chaque changement de panier, d'émirat ou de code promo
  useEffect(() => {
    if (!items.length) return;
    const ctrl = new AbortController();
    api<Quote>("/cart/quote", {
      method: "POST",
      json: { items, shippingZoneId: form.shippingZoneId ? Number(form.shippingZoneId) : null, promoCode },
      signal: ctrl.signal,
    })
      .then(setQuote)
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [items, form.shippingZoneId, promoCode]);

  const quote = items.length ? quoteState : null;
  const zone = zones.find((z) => String(z.id) === form.shippingZoneId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setPhoneError(false);
    setSubmitting(true);
    try {
      const res = await api<{ number: string; redirectUrl: string }>("/checkout", {
        method: "POST",
        json: {
          items,
          ...form,
          shippingZoneId: Number(form.shippingZoneId),
          promoCode: quote?.promo ? promoCode : null,
          locale,
        },
      });
      window.location.href = res.redirectUrl;
    } catch (err) {
      setSubmitting(false);
      if (err instanceof ApiError) {
        if (err.issues?.some((i) => i.path[0] === "phone")) {
          setPhoneError(true);
          return setError(t("errors.PHONE"));
        }
        if (err.code === "STOCK") return setError(t("errors.STOCK"));
        if (err.code === "EMPTY") return setError(t("errors.EMPTY"));
      }
      setError(t("errors.generic"));
    }
  }

  if (!cart.length) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 text-center">
        <p className="text-plum-soft">{tc("empty")}</p>
        <Link href="/shop" className="btn-primary mt-6">{tc("emptyCta")}</Link>
      </div>
    );
  }

  const problem = (variantId: number) => quote?.problems.find((p) => p.variantId === variantId);

  return (
    <form onSubmit={submit} className="mx-auto grid max-w-6xl gap-8 px-4 pb-16 pt-6 md:grid-cols-[minmax(0,1fr)_400px] md:pt-10">
      <div className="space-y-8">
        <h1 className="font-display text-3xl md:text-4xl">{t("title")}</h1>
        {!customer && (
          <p className="text-sm text-plum-soft">
            {t("guestOrLogin")}{" "}
            <Link href="/account?next=/checkout" className="font-bold text-rose underline">{t("login")}</Link>
          </p>
        )}

        <fieldset className="card space-y-4 p-5 md:p-6">
          <legend className="sr-only">{t("contact")}</legend>
          <h2 className="font-display text-xl">{t("contact")}</h2>
          <label className="block">
            <span className="label">{t("fullName")}</span>
            <input className="field" required autoComplete="name" value={form.fullName} onChange={set("fullName")} />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">{t("phone")}</span>
              <div className={`flex overflow-hidden rounded-xl border bg-white focus-within:border-rose ${phoneError ? "border-rose" : "border-line"}`} dir="ltr">
                <span className="flex items-center border-e border-line bg-sand px-3 text-sm font-semibold">+971</span>
                <input className="w-full px-3 py-3 text-base outline-none" required type="tel" inputMode="tel" autoComplete="tel-national" placeholder={t("phoneHint")} value={form.phone} onChange={set("phone")} />
              </div>
            </label>
            <label className="block">
              <span className="label">{t("email")}</span>
              <input className="field" required type="email" autoComplete="email" dir="ltr" value={form.email} onChange={set("email")} />
            </label>
          </div>
        </fieldset>

        <fieldset className="card space-y-4 p-5 md:p-6">
          <h2 className="font-display text-xl">{t("shipping")}</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">{t("emirate")}</span>
              <select className="field" required value={form.shippingZoneId} onChange={set("shippingZoneId")}>
                <option value="">{t("chooseEmirate")}</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>{pick(z, "name", locale)}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="label">{t("area")}</span>
              <input className="field" required value={form.area} onChange={set("area")} />
            </label>
            <label className="block">
              <span className="label">{t("street")}</span>
              <input className="field" value={form.street} onChange={set("street")} />
            </label>
            <label className="block">
              <span className="label">{t("building")}</span>
              <input className="field" value={form.building} onChange={set("building")} />
            </label>
            <label className="block">
              <span className="label">{t("apartment")}</span>
              <input className="field" value={form.apartment} onChange={set("apartment")} />
            </label>
            <label className="block">
              <span className="label">{t("landmark")}</span>
              <input className="field" value={form.landmark} onChange={set("landmark")} />
            </label>
          </div>
          <label className="block">
            <span className="label">{t("note")}</span>
            <textarea className="field min-h-20" value={form.customerNote} onChange={set("customerNote")} />
          </label>
          {customer && (
            <label className="flex items-center gap-3 text-sm">
              <input type="checkbox" className="size-5 accent-rose" checked={form.saveAddress} onChange={set("saveAddress")} />
              {t("saveAddress")}
            </label>
          )}
          {zone?.freeAbove != null && <p className="text-sm text-rose">{t("freeAbove", { amount: formatPrice(zone.freeAbove, locale) })}</p>}
        </fieldset>
      </div>

      {/* Récapitulatif */}
      <aside className="md:pt-16">
        <div className="card sticky top-24 space-y-4 p-5 md:p-6">
          <h2 className="font-display text-xl">{t("summary")}</h2>
          <ul className="space-y-3">
            {cart.map((item) => {
              const pb = problem(item.variantId);
              return (
                <li key={item.variantId} className="flex gap-3">
                  <div className="relative shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {item.image ? <img src={item.image} alt="" className="size-16 rounded-xl object-cover" /> : <div className="size-16 rounded-xl bg-sand" />}
                    <span className="absolute -top-2 end-[-6px] grid size-5 place-items-center rounded-full bg-plum text-[11px] font-bold text-white">{item.quantity}</span>
                  </div>
                  <div className="flex-1 text-sm">
                    <div className="font-semibold">{pick(item, "name", locale)}</div>
                    <div className="text-plum-soft">{tc("size", { size: item.size })}</div>
                    {pb && <div className="font-semibold text-rose">{pb.code === "STOCK" ? tc("stockIssue", { count: pb.available }) : tc("unavailable")}</div>}
                  </div>
                  <div className="text-sm font-bold">{formatPrice(item.price * item.quantity, locale)}</div>
                </li>
              );
            })}
          </ul>

          <div className="flex gap-2 border-t border-line pt-4">
            <input className="field py-2.5 uppercase" placeholder={t("promo")} value={promoInput} onChange={(e) => setPromoInput(e.target.value)} dir="ltr" />
            <button type="button" className="btn-outline px-5 py-2.5" onClick={() => setPromoCode(promoInput.trim() || null)}>{t("apply")}</button>
          </div>
          {promoCode && quote?.promo && <p className="text-sm font-semibold text-[#1a9e4b]">{t("promoApplied", { code: quote.promo.code })}</p>}
          {promoCode && quote?.promoError && <p className="text-sm font-semibold text-rose">{t(`promoErrors.${quote.promoError}` as "promoErrors.INVALID")}</p>}

          {quote && (
            <dl className="space-y-2 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt>{t("subtotal")}</dt><dd>{formatPrice(quote.subtotal, locale)}</dd></div>
              {quote.discount > 0 && (
                <div className="flex justify-between text-[#1a9e4b]"><dt>{t("discount")}</dt><dd>−{formatPrice(quote.discount, locale)}</dd></div>
              )}
              <div className="flex justify-between">
                <dt>{t("shippingFee")}</dt>
                <dd>{!quote.zone ? <span className="text-plum-soft">{t("chooseZoneForFee")}</span> : quote.shippingFee === 0 ? t("free") : formatPrice(quote.shippingFee, locale)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-3 text-lg font-bold"><dt>{t("total")}</dt><dd>{formatPrice(quote.total, locale)}</dd></div>
              <p className="text-xs text-plum-soft">{t("vat", { amount: formatPrice(quote.vatAmount, locale) })}</p>
            </dl>
          )}

          {error && <p className="rounded-xl bg-blush-light p-3 text-sm font-semibold text-rose-dark">{error}</p>}

          <button className="btn-primary w-full py-4 text-base" disabled={submitting || !quote || quote.problems.length > 0}>
            <Lock className="size-4" />
            {submitting ? t("paying") : t("pay", { amount: quote ? formatPrice(quote.total, locale) : "" })}
          </button>
          <p className="text-center text-xs text-plum-soft">{t("secure")}</p>
          <p className="flex items-center justify-center gap-2 text-xs font-semibold text-plum"><Package className="size-4 text-rose" />{t("discreet")}</p>
        </div>
      </aside>
    </form>
  );
}
