"use client";
import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { aed, btn, Empty, ErrorNote, inputCls, PageHeader, StatusBadge, useAdmin } from "@/components/admin/ui";

interface Row {
  id: number;
  code: string;
  nameEn: string;
  nameAr: string;
  price: number;
  status: string;
  isFeatured: boolean;
  category: string;
  image: string | null;
  stock: number;
  sizes: Array<{ size: string; stock: number }>;
}

export default function ProductsPage() {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (search) params.set("search", search);
  const { data, error } = useAdmin<Row[]>(`/products?${params}`);

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={data ? `${data.length} products` : undefined}
        actions={<Link href="/admin/products/new" className={btn.primary}><Plus className="size-4" /> New product</Link>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
        <input className={`${inputCls} max-w-xs`} placeholder="Search code or name…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className={`${inputCls} w-auto`} value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>
      <ErrorNote error={error} />
      {data?.length === 0 && <Empty>No products found.</Empty>}
      {!!data?.length && (
        <div className="overflow-x-auto rounded-2xl border border-line bg-white">
          <table className="w-full text-sm">
            <thead className="border-b border-line bg-sand/40 text-left text-xs uppercase tracking-wide text-plum-soft">
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Price</th>
                <th className="px-4 py-3">Stock by size</th>
              </tr>
            </thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id} className="border-b border-line last:border-0 hover:bg-ivory">
                  <td className="px-4 py-3">
                    <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {p.image ? <img src={p.image} alt="" className="size-12 rounded-lg object-cover" /> : <div className="size-12 rounded-lg bg-sand" />}
                      <span>
                        <span className="block font-semibold hover:text-rose">{p.nameEn} {p.isFeatured && <span className="text-xs text-rose">★</span>}</span>
                        <span className="block text-xs text-plum-soft">Ref {p.code} · {p.category}</span>
                      </span>
                    </Link>
                  </td>
                  <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                  <td className="whitespace-nowrap px-4 py-3 font-semibold">{aed(p.price)}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1">
                      {p.sizes.map((s) => (
                        <span key={s.size} className={`rounded px-1.5 py-0.5 text-xs font-semibold ${s.stock === 0 ? "bg-rose-50 text-rose-700" : s.stock <= 2 ? "bg-amber-50 text-amber-700" : "bg-sand text-plum"}`}>
                          {s.size}: {s.stock}
                        </span>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
