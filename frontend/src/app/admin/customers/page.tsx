"use client";
import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { aed, date, Empty, ErrorNote, inputCls, PageHeader, Panel, StatusBadge, useAdmin } from "@/components/admin/ui";

interface Row {
  id: number;
  email: string;
  phone: string | null;
  name: string;
  hasAccount: boolean;
  fit: { heightCm: number; weightKg: number } | null;
  orders: number;
  spent: number;
  createdAt: string;
}

interface Detail {
  id: number;
  email: string;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  hasAccount: boolean;
  fitProfile: { heightCm: number; weightKg: number } | null;
  addresses: Array<{ id: number; fullName: string; phone: string; area: string; street: string | null; building: string | null; shippingZone: { nameEn: string } }>;
  orders: Array<{ id: number; number: string; status: string; total: number; createdAt: string }>;
}

function CustomerDetail({ id }: { id: number }) {
  const { data: c } = useAdmin<Detail>(`/customers/${id}`);
  if (!c) return null;
  return (
    <Panel title={[c.firstName, c.lastName].filter(Boolean).join(" ") || c.email}>
      <div className="space-y-4 text-sm">
        <div>
          <a href={`mailto:${c.email}`} className="block text-rose">{c.email}</a>
          {c.phone && <a href={`https://wa.me/${c.phone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="block">{c.phone}</a>}
          {c.fitProfile && <p className="mt-1 text-plum-soft">Height {c.fitProfile.heightCm} cm · Weight {c.fitProfile.weightKg} kg</p>}
        </div>
        {c.addresses.length > 0 && (
          <div>
            <h3 className="mb-1 text-xs font-semibold uppercase text-plum-soft">Addresses</h3>
            {c.addresses.map((a) => (
              <p key={a.id}>{a.shippingZone.nameEn}, {a.area}{a.street && `, ${a.street}`}{a.building && `, ${a.building}`}</p>
            ))}
          </div>
        )}
        <div>
          <h3 className="mb-1 text-xs font-semibold uppercase text-plum-soft">Orders</h3>
          {c.orders.length ? (
            <ul className="space-y-1.5">
              {c.orders.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2">
                  <Link href={`/admin/orders/${o.id}`} className="font-mono text-rose">{o.number}</Link>
                  <StatusBadge status={o.status} />
                  <span className="font-semibold">{aed(o.total)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-plum-soft">No orders.</p>
          )}
        </div>
      </div>
    </Panel>
  );
}

function Customers() {
  const initial = Number(useSearchParams().get("id")) || null;
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<number | null>(initial);
  const { data, error } = useAdmin<Row[]>(`/customers${search ? `?search=${encodeURIComponent(search)}` : ""}`);

  return (
    <>
      <PageHeader title="Customers" subtitle="Accounts and guest buyers" />
      <input className={`${inputCls} mb-4 max-w-sm`} placeholder="Search name, email, phone…" value={search} onChange={(e) => setSearch(e.target.value)} />
      <ErrorNote error={error} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div>
          {data?.length === 0 && <Empty>No customers yet.</Empty>}
          {!!data?.length && (
            <div className="overflow-x-auto rounded-2xl border border-line bg-white">
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-sand/40 text-left text-xs uppercase tracking-wide text-plum-soft">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Since</th>
                    <th className="px-4 py-3">Orders</th>
                    <th className="px-4 py-3 text-right">Spent</th>
                  </tr>
                </thead>
                <tbody>
                  {data.map((c) => (
                    <tr key={c.id} onClick={() => setSelected(c.id)} className={`cursor-pointer border-b border-line last:border-0 hover:bg-ivory ${selected === c.id ? "bg-blush-light/50" : ""}`}>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{c.name || "—"} {c.hasAccount && <span className="ms-1 rounded bg-sand px-1.5 text-[10px] font-bold">ACCOUNT</span>}</div>
                        <div className="text-xs text-plum-soft">{c.email}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-plum-soft">{date(c.createdAt)}</td>
                      <td className="px-4 py-3">{c.orders}</td>
                      <td className="px-4 py-3 text-right font-semibold">{aed(c.spent)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {selected && <CustomerDetail key={selected} id={selected} />}
      </div>
    </>
  );
}

export default function CustomersPage() {
  return (
    <Suspense>
      <Customers />
    </Suspense>
  );
}
