"use client";
// Tableau de bord : chiffre d'affaires, commandes, meilleures ventes, stock bas.
import Link from "next/link";
import { useState } from "react";
import { aed, date, Panel, PageHeader, StatusBadge, useAdmin, ErrorNote } from "@/components/admin/ui";

interface Stats {
  days: number;
  revenue: number;
  orders: number;
  averageOrder: number;
  newCustomers: number;
  byStatus: Record<string, number>;
  revenueByDay: Array<{ date: string; total: number }>;
  topProducts: Array<{ code: string; nameEn: string; quantity: number; revenue: number }>;
  lowStock: Array<{ productId: number; code: string; nameEn: string; size: string; stock: number }>;
  recentOrders: Array<{ id: number; number: string; fullName: string; total: number; status: string; createdAt: string }>;
}

function RevenueChart({ series }: { series: Stats["revenueByDay"] }) {
  const max = Math.max(1, ...series.map((d) => d.total));
  return (
    <div>
      <div className="flex h-40 items-end gap-[2px]">
        {series.map((d) => (
          <div key={d.date} className="group relative flex-1">
            <div className="w-full rounded-t bg-rose/80 transition group-hover:bg-rose" style={{ height: `${Math.max(2, (d.total / max) * 160)}px` }} />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded bg-plum px-2 py-1 text-[11px] text-white group-hover:block">
              {date(d.date)} · {aed(d.total)}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-[11px] text-plum-soft">
        <span>{date(series[0]?.date)}</span>
        <span>{date(series[series.length - 1]?.date)}</span>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [days, setDays] = useState(30);
  const { data: s, error } = useAdmin<Stats>(`/stats?days=${days}`);

  const kpis = s
    ? [
        { label: "Revenue", value: aed(s.revenue) },
        { label: "Paid orders", value: s.orders },
        { label: "Average order", value: aed(s.averageOrder) },
        { label: "New customers", value: s.newCustomers },
      ]
    : [];

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle="Paid orders only (paid, preparing, shipped, delivered)"
        actions={
          <select className="rounded-lg border border-line bg-white px-3 py-2 text-sm" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
            <option value={365}>Last 12 months</option>
          </select>
        }
      />
      <ErrorNote error={error} />
      {s && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {kpis.map((k) => (
              <div key={k.label} className="rounded-2xl border border-line bg-white p-5">
                <div className="text-xs font-semibold uppercase tracking-wide text-plum-soft">{k.label}</div>
                <div className="mt-2 text-2xl font-bold">{k.value}</div>
              </div>
            ))}
          </div>

          <Panel title="Revenue per day">
            <RevenueChart series={s.revenueByDay} />
          </Panel>

          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title="Best sellers">
              {s.topProducts.length ? (
                <table className="w-full text-sm">
                  <tbody>
                    {s.topProducts.map((p) => (
                      <tr key={p.code} className="border-b border-line last:border-0">
                        <td className="py-2.5 font-semibold">{p.nameEn}</td>
                        <td className="py-2.5 text-plum-soft">{p.quantity} sold</td>
                        <td className="py-2.5 text-right font-semibold">{aed(p.revenue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <p className="text-sm text-plum-soft">No sales in this period yet.</p>
              )}
            </Panel>

            <Panel title="Low stock (2 or less)">
              {s.lowStock.length ? (
                <ul className="divide-y divide-line text-sm">
                  {s.lowStock.map((v) => (
                    <li key={`${v.productId}-${v.size}`} className="flex items-center justify-between py-2.5">
                      <Link href={`/admin/products/${v.productId}`} className="font-semibold hover:text-rose">{v.nameEn} — {v.size}</Link>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${v.stock === 0 ? "bg-rose-50 text-rose-700" : "bg-amber-50 text-amber-700"}`}>
                        {v.stock === 0 ? "Out of stock" : `${v.stock} left`}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-plum-soft">All published sizes are well stocked.</p>
              )}
            </Panel>
          </div>

          <Panel title="Latest orders" actions={<Link href="/admin/orders" className="text-sm font-semibold text-rose">All orders →</Link>}>
            {s.recentOrders.length ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <tbody>
                    {s.recentOrders.map((o) => (
                      <tr key={o.id} className="border-b border-line last:border-0">
                        <td className="py-2.5"><Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold hover:text-rose">{o.number}</Link></td>
                        <td className="py-2.5">{o.fullName}</td>
                        <td className="py-2.5 text-plum-soft">{date(o.createdAt, true)}</td>
                        <td className="py-2.5"><StatusBadge status={o.status} /></td>
                        <td className="py-2.5 text-right font-semibold">{aed(o.total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-plum-soft">No orders yet.</p>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
