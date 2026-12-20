"use client";
// Confirmation après paiement. Le webhook Stripe peut arriver quelques secondes
// après la redirection : on revérifie le statut tant qu'il est « NEW ».
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { CheckCircle2 } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { api } from "@/lib/client";
import type { PublicOrder } from "@/lib/types";
import { OrderSummary } from "@/components/shop/OrderSummary";
import { useShop } from "@/components/shop/ShopProvider";

function Success() {
  const t = useTranslations("order");
  const number = useSearchParams().get("order");
  const { clearCart } = useShop();
  const [order, setOrder] = useState<PublicOrder | null>(null);

  useEffect(() => {
    clearCart();
  }, [clearCart]);

  useEffect(() => {
    if (!number) return;
    let tries = 0;
    let timer: number;
    const load = () =>
      api<PublicOrder>(`/orders/confirmation/${encodeURIComponent(number)}`)
        .then((o) => {
          setOrder(o);
          if (o.status === "NEW" && tries++ < 10) timer = window.setTimeout(load, 2000);
        })
        .catch(() => undefined);
    load();
    return () => window.clearTimeout(timer);
  }, [number]);

  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <div className="text-center">
        <CheckCircle2 className="mx-auto size-16 text-rose" strokeWidth={1.5} />
        <h1 className="mt-4 font-display text-3xl">{t("thanks", { name: order?.fullName.split(" ")[0] ?? "" })}</h1>
        <p className="mt-2 text-plum-soft">{order?.status === "NEW" ? t("pending") : t("confirmed")}</p>
      </div>
      {order && (
        <div className="mt-8">
          <OrderSummary order={order} />
          <p className="mt-4 text-center text-sm text-plum-soft">{t("keep")}</p>
          <div className="mt-6 text-center">
            <Link href="/track" className="btn-outline">{t("trackCta")}</Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SuccessPage() {
  return (
    <Suspense>
      <Success />
    </Suspense>
  );
}
