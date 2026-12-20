"use client";
// Suivi de commande : numéro + téléphone
import { useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/client";
import type { PublicOrder } from "@/lib/types";
import { OrderSummary } from "@/components/shop/OrderSummary";

export default function TrackPage() {
  const t = useTranslations("track");
  const [number, setNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [order, setOrder] = useState<PublicOrder | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setNotFound(false);
    try {
      setOrder(await api<PublicOrder>(`/orders/track?number=${encodeURIComponent(number.trim())}&phone=${encodeURIComponent(phone)}`));
    } catch {
      setOrder(null);
      setNotFound(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-center font-display text-3xl">{t("title")}</h1>
      <p className="mt-2 text-center text-plum-soft">{t("text")}</p>
      <form onSubmit={submit} className="card mt-8 space-y-4 p-5 md:p-6">
        <label className="block">
          <span className="label">{t("number")}</span>
          <input className="field uppercase" dir="ltr" required placeholder="MAA-2026-00001" value={number} onChange={(e) => setNumber(e.target.value)} />
        </label>
        <label className="block">
          <span className="label">{t("phone")}</span>
          <input className="field" dir="ltr" type="tel" required placeholder="050 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} />
        </label>
        {notFound && <p className="text-sm font-semibold text-rose">{t("notFound")}</p>}
        <button className="btn-primary w-full" disabled={busy}>{t("submit")}</button>
      </form>
      {order && (
        <div className="mt-8">
          <OrderSummary order={order} />
        </div>
      )}
    </div>
  );
}
