"use client";
import Link from "next/link";
import { useState } from "react";
import { aed, date, Empty, ErrorNote, inputCls, PageHeader, StatusBadge, STATUS_LABEL, useAdmin } from "@/components/admin/ui";

interface OrdersPage {
  total: number;
  page: number;
  pages: number;
  orders: Array<{ id: number; number: string; status: string; fullName: string; phone: string; emirate: string; total: number; items: number; createdAt: string }>;
}

const FILTERS = ["", "PAID", "PREPARING", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED", "NEW"];

export default function OrdersPage() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const params = new URLSearchParams({ page: String(page) });
  if (status) params.set("status", status);
  if (query) params.set("search", query);
  const { data, error, loading } = useAdmin<OrdersPage>(`/orders?${params}`);

  return (
    <>
      <PageHeader title="Orders" subtitle={data ? `${data.total} orders` : undefined} />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <button
            key={f || "all"}
            onClick={() => {
              setStatus(f);
              setPage(1);
            }}
            className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${status === f ? "border-rose bg-rose text-white" : "border-line bg-white text-plum-soft"}`}
          >
            {f ? STATUS_LABEL[f] : "All paid & closed"}
          </button>
        ))}
      </div>
      <form
        className="mb-4"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search.trim());
          setPage(1);
        }}
      >
        <input className={`${inputCls} max-w-sm`} placeholder="Search number, name, phone, email…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </form>
      <ErrorNote error={error} />
      {data && data.orders.length === 0 && !loading && <Empty>No orders match.</Empty>}
      {data && data.orders.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-sand/40 text-left text-xs uppercase tracking-wide text-plum-soft">
              <tr>
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Emirate</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              {data.orders.map((o) => (
                <tr key={o.id} className="border-b border-line last:border-0 hover:bg-ivory">
                  <td className="px-4 py-3"><Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold text-rose">{o.number}</Link></td>
                  <td className="whitespace-nowrap px-4 py-3 text-plum-soft">{date(o.createdAt, true)}</td>
                  <td className="px-4 py-3">
                    <div className="font-semibold">{o.fullName}</div>
                    <div className="text-xs text-plum-soft">{o.phone}</div>
                  </td>
                  <td className="px-4 py-3">{o.emirate}</td>
                  <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                  <td className="px-4 py-3 text-right font-semibold">{aed(o.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg border border-line bg-white px-3 py-1.5 disabled:opacity-40">← Previous</button>
          <span>Page {data.page} / {data.pages}</span>
          <button disabled={page >= data.pages} onClick={() => setPage(page + 1)} className="rounded-lg border border-line bg-white px-3 py-1.5 disabled:opacity-40">Next →</button>
        </div>
      )}
    </>
  );
}
