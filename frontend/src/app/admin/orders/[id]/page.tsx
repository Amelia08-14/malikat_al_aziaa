"use client";
// Détail d'une commande : statut, numéro de suivi, note interne, remboursement Stripe en un clic.
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/client";
import { aed, btn, date, ErrorNote, Field, inputCls, PageHeader, Panel, StatusBadge, STATUS_LABEL, useAdmin } from "@/components/admin/ui";

interface Order {
  id: number;
  number: string;
  status: string;
  locale: string;
  email: string;
  phone: string;
  fullName: string;
  emirate: string;
  area: string;
  street: string | null;
  building: string | null;
  apartment: string | null;
  landmark: string | null;
  customerNote: string | null;
  adminNote: string | null;
  subtotal: number;
  discount: number;
  shippingFee: number;
  total: number;
  vatAmount: number;
  trackingNumber: string | null;
  createdAt: string;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  promoCode: { code: string } | null;
  customer: { id: number; email: string } | null;
  items: Array<{ id: number; productCode: string; nameEn: string; nameAr: string; size: string; sku: string; unitPrice: number; quantity: number; lineTotal: number }>;
  payments: Array<{ id: number; provider: string; status: string; amount: number; refundedAmount: number; stripePaymentIntentId: string | null; createdAt: string }>;
}

const NEXT_STATUS: Record<string, string[]> = {
  NEW: ["CANCELLED"],
  PAID: ["PREPARING", "SHIPPED", "CANCELLED"],
  PREPARING: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED"],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
};

export default function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { data: o, setData, error } = useAdmin<Order>(`/orders/${id}`);
  const [tracking, setTracking] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (o) {
      setTracking(o.trackingNumber ?? "");
      setNote(o.adminNote ?? "");
    }
  }, [o]);

  async function run(fn: () => Promise<Order>) {
    setBusy(true);
    setActionError(null);
    try {
      setData(await fn());
    } catch (e) {
      setActionError(e instanceof ApiError ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const setStatus = (status: string) => {
    if (status === "CANCELLED" && !confirm("Cancel this order? Stock will be put back. This does not refund the customer — use Refund for that.")) return;
    run(() => api<Order>(`/admin/orders/${id}/status`, { method: "PUT", json: { status, trackingNumber: tracking || null } }));
  };

  const refund = () => {
    if (!o || !confirm(`Refund ${aed(o.total)} to the customer? This cannot be undone.`)) return;
    run(() => api<Order>(`/admin/orders/${id}/refund`, { method: "POST" }));
  };

  if (error) return <ErrorNote error={error} />;
  if (!o) return null;
  const canRefund = ["PAID", "PREPARING", "SHIPPED", "DELIVERED"].includes(o.status) && o.payments.some((p) => p.status === "SUCCEEDED");

  return (
    <>
      <Link href="/admin/orders" className="mb-3 inline-block text-sm text-plum-soft hover:text-rose">← Orders</Link>
      <PageHeader
        title={o.number}
        subtitle={`Placed ${date(o.createdAt, true)} · ${o.locale === "ar" ? "Arabic" : "English"} shop`}
        actions={<StatusBadge status={o.status} />}
      />
      <ErrorNote error={actionError} />
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-6">
          <Panel title="Items">
            <table className="w-full text-sm">
              <tbody>
                {o.items.map((i) => (
                  <tr key={i.id} className="border-b border-line last:border-0">
                    <td className="py-3">
                      <div className="font-semibold">{i.nameEn}</div>
                      <div className="text-xs text-plum-soft" dir="rtl">{i.nameAr}</div>
                      <div className="text-xs text-plum-soft">SKU {i.sku}</div>
                    </td>
                    <td className="py-3 font-bold">{i.size}</td>
                    <td className="py-3 text-plum-soft">{aed(i.unitPrice)} × {i.quantity}</td>
                    <td className="py-3 text-right font-semibold">{aed(i.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <dl className="mt-4 space-y-1.5 border-t border-line pt-4 text-sm">
              <div className="flex justify-between"><dt>Subtotal</dt><dd>{aed(o.subtotal)}</dd></div>
              {o.discount > 0 && <div className="flex justify-between"><dt>Discount {o.promoCode && <span className="font-mono text-xs">({o.promoCode.code})</span>}</dt><dd>−{aed(o.discount)}</dd></div>}
              <div className="flex justify-between"><dt>Delivery</dt><dd>{o.shippingFee ? aed(o.shippingFee) : "Free"}</dd></div>
              <div className="flex justify-between text-base font-bold"><dt>Total</dt><dd>{aed(o.total)}</dd></div>
              <div className="flex justify-between text-xs text-plum-soft"><dt>of which VAT 5%</dt><dd>{aed(o.vatAmount)}</dd></div>
            </dl>
          </Panel>

          <Panel title="Fulfilment">
            <div className="space-y-4">
              <Field label="Tracking number (courier)">
                <input className={inputCls} value={tracking} onChange={(e) => setTracking(e.target.value)} placeholder="Optional" />
              </Field>
              <div className="flex flex-wrap gap-2">
                {NEXT_STATUS[o.status].map((s) => (
                  <button key={s} className={s === "CANCELLED" ? btn.danger : btn.primary} disabled={busy} onClick={() => setStatus(s)}>
                    Mark as {STATUS_LABEL[s].toLowerCase()}
                  </button>
                ))}
                {canRefund && (
                  <button className={btn.danger} disabled={busy} onClick={refund}>
                    Refund {aed(o.total)}
                  </button>
                )}
                {o.trackingNumber !== (tracking || null) && ["SHIPPED", "DELIVERED"].includes(o.status) && (
                  <button className={btn.secondary} disabled={busy} onClick={() => setStatus(o.status)}>Save tracking</button>
                )}
              </div>
              <ul className="space-y-1 text-xs text-plum-soft">
                {o.paidAt && <li>Paid {date(o.paidAt, true)}</li>}
                {o.shippedAt && <li>Shipped {date(o.shippedAt, true)}</li>}
                {o.deliveredAt && <li>Delivered {date(o.deliveredAt, true)}</li>}
                {o.cancelledAt && <li>Cancelled {date(o.cancelledAt, true)}</li>}
              </ul>
            </div>
          </Panel>

          <Panel title="Internal note">
            <textarea className={`${inputCls} min-h-24`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Only visible in the back-office" />
            <button
              className={`${btn.secondary} mt-3`}
              disabled={busy || note === (o.adminNote ?? "")}
              onClick={() => run(() => api<Order>(`/admin/orders/${id}/note`, { method: "PUT", json: { adminNote: note || null } }))}
            >
              Save note
            </button>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Customer">
            <div className="space-y-1 text-sm">
              <div className="font-semibold">{o.fullName}</div>
              <a href={`tel:${o.phone}`} className="block text-rose">{o.phone}</a>
              <a href={`https://wa.me/${o.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="block text-[#1a9e4b]">WhatsApp</a>
              <a href={`mailto:${o.email}`} className="block break-all text-plum-soft">{o.email}</a>
              {o.customer ? (
                <Link href={`/admin/customers?id=${o.customer.id}`} className="block pt-1 text-xs font-semibold text-rose">Has an account →</Link>
              ) : (
                <span className="block pt-1 text-xs text-plum-soft">Guest checkout</span>
              )}
            </div>
          </Panel>
          <Panel title="Delivery address">
            <address className="space-y-0.5 text-sm not-italic">
              <div className="font-semibold">{o.emirate}</div>
              <div>{o.area}</div>
              {o.street && <div>{o.street}</div>}
              {(o.building || o.apartment) && <div>{[o.building, o.apartment && `Apt ${o.apartment}`].filter(Boolean).join(", ")}</div>}
              {o.landmark && <div className="text-plum-soft">Landmark: {o.landmark}</div>}
            </address>
            {o.customerNote && <p className="mt-3 rounded-lg bg-ivory p-3 text-sm">“{o.customerNote}”</p>}
          </Panel>
          <Panel title="Payment">
            {o.payments.map((p) => (
              <div key={p.id} className="space-y-1 text-sm">
                <div className="flex items-center justify-between">
                  <span className="font-semibold capitalize">{p.provider === "mock" ? "Test payment" : "Stripe"}</span>
                  <span className="text-xs font-semibold">{p.status}</span>
                </div>
                <div className="text-plum-soft">{aed(p.amount)}{p.refundedAmount > 0 && ` · refunded ${aed(p.refundedAmount)}`}</div>
                {p.stripePaymentIntentId && (
                  <a href={`https://dashboard.stripe.com/payments/${p.stripePaymentIntentId}`} target="_blank" rel="noopener noreferrer" className="block text-xs text-rose">Open in Stripe →</a>
                )}
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </>
  );
}
