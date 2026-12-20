"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import { btn, ErrorNote, PageHeader, useAdmin } from "@/components/admin/ui";

interface Chart { id: number; code: string; name: string; method: string; products: Array<{ id: number; code: string }> }

export default function SizeChartsPage() {
  const { data, error } = useAdmin<Chart[]>("/size-charts");
  return (
    <>
      <PageHeader
        title="Size charts"
        subtitle="The rules behind “Find my size”, taken from the Excel size tables. One chart can be shared by several products."
        actions={<Link href="/admin/size-charts/new" className={btn.primary}><Plus className="size-4" /> New chart</Link>}
      />
      <ErrorNote error={error} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data?.map((c) => (
          <Link key={c.id} href={`/admin/size-charts/${c.id}`} className="rounded-2xl border border-line bg-white p-5 transition hover:border-rose">
            <div className="flex items-center justify-between">
              <span className="font-mono text-lg font-bold">{c.code}</span>
              <span className="rounded-full bg-sand px-2 py-0.5 text-[11px] font-semibold">{c.method === "HEIGHT_WEIGHT" ? "Height + weight" : "Weight threshold"}</span>
            </div>
            <p className="mt-1 text-sm text-plum-soft">{c.name}</p>
            <p className="mt-3 text-xs text-plum-soft">Used by: {c.products.map((p) => p.code).join(", ") || "no product"}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
