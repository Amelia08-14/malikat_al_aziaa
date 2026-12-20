"use client";
import { useState } from "react";
import { api } from "@/lib/client";
import { btn, cellInput, ErrorNote, PageHeader, useAdmin } from "@/components/admin/ui";

interface Zone {
  id: number;
  code: string;
  nameAr: string;
  nameEn: string;
  fee: number;
  freeAbove: number | null;
  etaDaysMin: number;
  etaDaysMax: number;
  isActive: boolean;
}

export default function ShippingPage() {
  const { data, error } = useAdmin<Zone[]>("/shipping-zones");
  const [zones, setZones] = useState<Zone[]>([]);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  const [loadedFrom, setLoadedFrom] = useState<Zone[] | null>(null);
  if (data && data !== loadedFrom) {
    setLoadedFrom(data);
    setZones(data);
  }

  const update = (id: number, patch: Partial<Zone>) => setZones((zs) => zs.map((z) => (z.id === id ? { ...z, ...patch } : z)));

  async function save(z: Zone) {
    setSaveError(null);
    try {
      await api(`/admin/shipping-zones/${z.id}`, {
        method: "PUT",
        json: { nameAr: z.nameAr, nameEn: z.nameEn, fee: Number(z.fee), freeAbove: z.freeAbove === null || (z.freeAbove as unknown) === "" ? null : Number(z.freeAbove), etaDaysMin: Number(z.etaDaysMin), etaDaysMax: Number(z.etaDaysMax), isActive: z.isActive },
      });
      setSavedId(z.id);
      setTimeout(() => setSavedId(null), 1500);
    } catch (e) {
      setSaveError((e as Error).message);
    }
  }

  return (
    <>
      <PageHeader title="Shipping zones" subtitle="Delivery fee per emirate (AED, VAT included). Leave “free above” empty for no free delivery." />
      <ErrorNote error={error || saveError} />
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-sand/40 text-left text-xs uppercase tracking-wide text-plum-soft">
            <tr>
              <th className="px-4 py-3">Emirate</th>
              <th className="px-4 py-3">Fee</th>
              <th className="px-4 py-3">Free above</th>
              <th className="px-4 py-3">Days</th>
              <th className="px-4 py-3">Active</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {zones.map((z) => (
              <tr key={z.id} className="border-b border-line last:border-0">
                <td className="px-4 py-3">
                  <div className="font-semibold">{z.nameEn}</div>
                  <div className="text-xs text-plum-soft" dir="rtl">{z.nameAr}</div>
                </td>
                <td className="px-4 py-3"><input className={`${cellInput} w-24`} type="number" min={0} value={z.fee} onChange={(e) => update(z.id, { fee: e.target.value as unknown as number })} /></td>
                <td className="px-4 py-3"><input className={`${cellInput} w-24`} type="number" min={0} placeholder="—" value={z.freeAbove ?? ""} onChange={(e) => update(z.id, { freeAbove: (e.target.value === "" ? null : e.target.value) as unknown as number })} /></td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <input className={`${cellInput} w-14`} type="number" min={0} value={z.etaDaysMin} onChange={(e) => update(z.id, { etaDaysMin: Number(e.target.value) })} />
                    –
                    <input className={`${cellInput} w-14`} type="number" min={0} value={z.etaDaysMax} onChange={(e) => update(z.id, { etaDaysMax: Number(e.target.value) })} />
                  </div>
                </td>
                <td className="px-4 py-3"><input type="checkbox" className="size-4 accent-rose" checked={z.isActive} onChange={(e) => update(z.id, { isActive: e.target.checked })} /></td>
                <td className="px-4 py-3 text-right"><button className={btn.secondary} onClick={() => save(z)}>{savedId === z.id ? "Saved ✓" : "Save"}</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
