"use client";
import { useLocale, useTranslations } from "next-intl";
import { formatPrice, pick } from "@/lib/format";
import type { OrderStatus, PublicOrder } from "@/lib/types";

const STEPS: OrderStatus[] = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"];

// Détail d'une commande (confirmation, suivi, historique du compte)
export function OrderSummary({ order, showProgress = true }: { order: PublicOrder; showProgress?: boolean }) {
  const t = useTranslations("order");
  const tc = useTranslations("checkout");
  const locale = useLocale();
  const current = STEPS.indexOf(order.status);

  return (
    <div className="card space-y-5 p-5 md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs text-plum-soft">{t("number")}</div>
          <div className="font-mono text-lg font-bold" dir="ltr">{order.number}</div>
        </div>
        <span className={`rounded-full px-3 py-1.5 text-xs font-bold ${order.status === "CANCELLED" || order.status === "REFUNDED" ? "bg-sand text-plum-soft" : "bg-blush-light text-rose"}`}>
          {t(`status.${order.status}`)}
        </span>
      </div>

      {showProgress && current >= 0 && (
        <ol className="grid grid-cols-4 gap-1">
          {STEPS.map((s, i) => (
            <li key={s} className="text-center">
              <div className={`h-1.5 rounded-full ${i <= current ? "bg-rose" : "bg-line"}`} />
              <div className={`mt-2 text-[11px] font-semibold ${i <= current ? "text-plum" : "text-plum-soft/60"}`}>{t(`status.${s}`)}</div>
            </li>
          ))}
        </ol>
      )}
      {order.trackingNumber && <p className="text-sm">{t("tracking", { number: order.trackingNumber })}</p>}

      <div>
        <h3 className="mb-2 text-sm font-semibold text-plum-soft">{t("items")}</h3>
        <ul className="space-y-1.5 text-sm">
          {order.items.map((i, k) => (
            <li key={k} className="flex justify-between gap-3">
              <span>{pick(i, "name", locale)} — {i.size} × {i.quantity}</span>
              <span className="font-semibold">{formatPrice(i.lineTotal, locale)}</span>
            </li>
          ))}
        </ul>
      </div>

      <dl className="space-y-1.5 border-t border-line pt-4 text-sm">
        <div className="flex justify-between"><dt>{tc("subtotal")}</dt><dd>{formatPrice(order.subtotal, locale)}</dd></div>
        {order.discount > 0 && <div className="flex justify-between"><dt>{tc("discount")}</dt><dd>−{formatPrice(order.discount, locale)}</dd></div>}
        <div className="flex justify-between"><dt>{tc("shippingFee")}</dt><dd>{order.shippingFee === 0 ? tc("free") : formatPrice(order.shippingFee, locale)}</dd></div>
        <div className="flex justify-between text-base font-bold"><dt>{tc("total")}</dt><dd>{formatPrice(order.total, locale)}</dd></div>
        <p className="text-xs text-plum-soft">{tc("vat", { amount: formatPrice(order.vatAmount, locale) })}</p>
      </dl>

      <p className="text-sm text-plum-soft">{t("deliverTo")}: <b className="text-plum">{order.fullName} — {order.emirate}, {order.area}</b></p>
    </div>
  );
}
