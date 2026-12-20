"use client";
import { useState } from "react";
import { Plus } from "lucide-react";
import { api, ApiError } from "@/lib/client";
import { aed, btn, date, Empty, ErrorNote, Field, inputCls, PageHeader, Panel, useAdmin } from "@/components/admin/ui";

interface Promo {
  id: number;
  code: string;
  type: "PERCENT" | "FIXED";
  value: number;
  minSubtotal: number | null;
  maxUses: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
}

type FormState = { id?: number; code: string; type: "PERCENT" | "FIXED"; value: string; minSubtotal: string; maxUses: string; startsAt: string; endsAt: string; isActive: boolean };
const BLANK: FormState = { code: "", type: "PERCENT", value: "10", minSubtotal: "", maxUses: "", startsAt: "", endsAt: "", isActive: true };

export default function PromosPage() {
  const { data, reload, error } = useAdmin<Promo[]>("/promos");
  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const edit = (p: Promo) =>
    setForm({
      id: p.id,
      code: p.code,
      type: p.type,
      value: String(p.value),
      minSubtotal: p.minSubtotal?.toString() ?? "",
      maxUses: p.maxUses?.toString() ?? "",
      startsAt: p.startsAt?.slice(0, 10) ?? "",
      endsAt: p.endsAt?.slice(0, 10) ?? "",
      isActive: p.isActive,
    });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setFormError(null);
    const body = {
      code: form.code,
      type: form.type,
      value: Number(form.value),
      minSubtotal: form.minSubtotal ? Number(form.minSubtotal) : null,
      maxUses: form.maxUses ? Number(form.maxUses) : null,
      startsAt: form.startsAt || null,
      endsAt: form.endsAt ? `${form.endsAt}T23:59:59+04:00` : null,
      isActive: form.isActive,
    };
    try {
      await api(form.id ? `/admin/promos/${form.id}` : "/admin/promos", { method: form.id ? "PUT" : "POST", json: body });
      setForm(null);
      reload();
    } catch (err) {
      setFormError(err instanceof ApiError ? (err.code === "DUPLICATE" ? "This code already exists" : err.issues?.map((i) => i.message).join(" · ") || err.message) : "Save failed");
    }
  }

  async function remove(p: Promo) {
    if (!confirm(`Delete ${p.code}?`)) return;
    await api(`/admin/promos/${p.id}`, { method: "DELETE" });
    reload();
  }

  const set = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => f && { ...f, [k]: e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value });

  return (
    <>
      <PageHeader title="Promo codes" actions={<button className={btn.primary} onClick={() => setForm(BLANK)}><Plus className="size-4" /> New code</button>} />
      <ErrorNote error={error} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          {data?.length === 0 && <Empty>No promo codes yet.</Empty>}
          {!!data?.length && (
            <div className="overflow-x-auto rounded-2xl border border-line bg-white">
              <table className="w-full text-sm">
                <thead className="border-b border-line bg-sand/40 text-left text-xs uppercase tracking-wide text-plum-soft">
                  <tr><th className="px-4 py-3">Code</th><th className="px-4 py-3">Discount</th><th className="px-4 py-3">Used</th><th className="px-4 py-3">Valid</th><th /></tr>
                </thead>
                <tbody>
                  {data.map((p) => (
                    <tr key={p.id} className={`border-b border-line last:border-0 ${p.isActive ? "" : "opacity-50"}`}>
                      <td className="px-4 py-3"><button onClick={() => edit(p)} className="font-mono font-bold text-rose">{p.code}</button></td>
                      <td className="px-4 py-3">{p.type === "PERCENT" ? `${p.value}%` : aed(p.value)}{p.minSubtotal ? <span className="block text-xs text-plum-soft">from {aed(p.minSubtotal)}</span> : null}</td>
                      <td className="px-4 py-3">{p.usedCount}{p.maxUses ? ` / ${p.maxUses}` : ""}</td>
                      <td className="px-4 py-3 text-xs text-plum-soft">{p.startsAt || p.endsAt ? `${date(p.startsAt) ?? ""} → ${date(p.endsAt)}` : "Always"}</td>
                      <td className="px-4 py-3 text-right"><button onClick={() => remove(p)} className="text-xs font-semibold text-rose-700">Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
        {form && (
          <Panel title={form.id ? `Edit ${form.code}` : "New promo code"}>
            <form onSubmit={save} className="space-y-3">
              <Field label="Code"><input className={`${inputCls} font-mono uppercase`} required value={form.code} onChange={set("code")} /></Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Type">
                  <select className={inputCls} value={form.type} onChange={set("type")}>
                    <option value="PERCENT">Percentage</option>
                    <option value="FIXED">Fixed AED</option>
                  </select>
                </Field>
                <Field label={form.type === "PERCENT" ? "Percent" : "Amount (AED)"}><input className={inputCls} type="number" min={1} step="0.01" required value={form.value} onChange={set("value")} /></Field>
                <Field label="Minimum order"><input className={inputCls} type="number" min={0} placeholder="None" value={form.minSubtotal} onChange={set("minSubtotal")} /></Field>
                <Field label="Max uses"><input className={inputCls} type="number" min={1} placeholder="Unlimited" value={form.maxUses} onChange={set("maxUses")} /></Field>
                <Field label="Starts"><input className={inputCls} type="date" value={form.startsAt} onChange={set("startsAt")} /></Field>
                <Field label="Ends"><input className={inputCls} type="date" value={form.endsAt} onChange={set("endsAt")} /></Field>
              </div>
              <label className="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" className="size-4 accent-rose" checked={form.isActive} onChange={set("isActive")} /> Active</label>
              <ErrorNote error={formError} />
              <div className="flex gap-2">
                <button className={btn.primary}>Save</button>
                <button type="button" className={btn.secondary} onClick={() => setForm(null)}>Cancel</button>
              </div>
            </form>
          </Panel>
        )}
      </div>
    </>
  );
}
