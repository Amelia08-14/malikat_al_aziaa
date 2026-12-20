"use client";
// Paiement simulé : utilisé tant que les clés Stripe ne sont pas configurées.
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { FlaskConical } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { api } from "@/lib/client";

function Mock() {
  const t = useTranslations("mock");
  const tc = useTranslations("common");
  const number = useSearchParams().get("order") ?? "";
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function pay(outcome: "success" | "fail") {
    setBusy(true);
    await api(`/payments/mock/${encodeURIComponent(number)}`, { method: "POST", json: { outcome } }).catch(() => undefined);
    if (outcome === "success") router.replace(`/checkout/success?order=${encodeURIComponent(number)}`);
    else {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <div className="card space-y-5 p-6 text-center">
        <FlaskConical className="mx-auto size-12 text-rose" strokeWidth={1.5} />
        <h1 className="font-display text-2xl">{t("title")}</h1>
        <p className="text-sm text-plum-soft">{t("text")}</p>
        <p className="font-bold">{t("order")} <span className="font-mono" dir="ltr">{number}</span></p>
        {failed ? (
          <>
            <p className="font-semibold text-rose">{t("failed")}</p>
            <Link href="/checkout" className="btn-outline w-full">{tc("back")}</Link>
          </>
        ) : (
          <div className="space-y-3">
            <button className="btn-primary w-full py-4" disabled={busy} onClick={() => pay("success")}>{t("success")}</button>
            <button className="btn-outline w-full" disabled={busy} onClick={() => pay("fail")}>{t("fail")}</button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function MockPaymentPage() {
  return (
    <Suspense>
      <Mock />
    </Suspense>
  );
}
