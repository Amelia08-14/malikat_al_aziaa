"use client";
// Éditeur de tableau de tailles : tranches de hauteur, ajustements selon le
// poids (au-dessus / en dessous du poids standard = hauteur − 100), ou seuils
// de poids (méthode du 1010). Un testeur montre le résultat en direct.
import Link from "next/link";
import { use, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/client";
import { ALL_SIZES, calculateSize, type AdjRule, type HeightRange, type SizeChartRules, type SizeName, type WeightThresholds } from "@/lib/sizeCalc";
import { btn, ErrorNote, Field, inputCls, PageHeader, Panel, useAdmin } from "@/components/admin/ui";

interface Chart {
  id?: number;
  code: string;
  name: string;
  method: "HEIGHT_WEIGHT" | "WEIGHT_THRESHOLD";
  heightRanges: HeightRange[] | null;
  upwardRules: AdjRule[] | null;
  downwardRules: AdjRule[] | null;
  weightThresholds: WeightThresholds | null;
  notes: string | null;
  products?: Array<{ id: number; code: string; nameEn: string }>;
}

const EMPTY: Chart = {
  code: "",
  name: "",
  method: "HEIGHT_WEIGHT",
  heightRanges: [{ maxHeight: 160, size: "S" }, { maxHeight: 170, size: "M" }, { maxHeight: null, size: "L" }],
  upwardRules: [{ maxDeviation: 9, steps: 0 }, { maxDeviation: null, steps: 1 }],
  downwardRules: [{ maxDeviation: 9, steps: 0 }, { maxDeviation: null, steps: 1 }],
  weightThresholds: { below: "S", atOrAbove: "XL", ranges: [{ maxHeight: 160, threshold: 65 }, { maxHeight: null, threshold: 75 }] },
  notes: null,
};

const num = (v: string) => (v.trim() === "" ? null : Number(v));

function RulesTable({ title, help, rules, onChange }: { title: string; help: string; rules: AdjRule[]; onChange: (r: AdjRule[]) => void }) {
  return (
    <Panel title={title}>
      <p className="mb-3 text-xs text-plum-soft">{help}</p>
      <table className="w-full text-sm">
        <thead className="text-left text-xs uppercase text-plum-soft">
          <tr><th className="pb-2">Difference up to (kg)</th><th className="pb-2">Sizes to move</th><th /></tr>
        </thead>
        <tbody>
          {rules.map((r, i) => (
            <tr key={i}>
              <td className="py-1 pe-2"><input className={inputCls} placeholder="beyond" value={r.maxDeviation ?? ""} onChange={(e) => onChange(rules.map((x, j) => (j === i ? { ...x, maxDeviation: num(e.target.value) } : x)))} /></td>
              <td className="py-1 pe-2"><input className={inputCls} type="number" min={0} max={10} value={r.steps} onChange={(e) => onChange(rules.map((x, j) => (j === i ? { ...x, steps: Number(e.target.value) } : x)))} /></td>
              <td><button type="button" className="p-1 text-rose-700" onClick={() => onChange(rules.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button type="button" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-rose" onClick={() => onChange([...rules, { maxDeviation: null, steps: (rules.at(-1)?.steps ?? 0) + 1 }])}>
        <Plus className="size-4" /> Add row
      </button>
    </Panel>
  );
}

export default function SizeChartEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const { data } = useAdmin<Chart>(isNew ? null : `/size-charts/${id}`);
  const [c, setC] = useState<Chart>(EMPTY);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [test, setTest] = useState({ h: "160", w: "65" });

  const [loadedFrom, setLoadedFrom] = useState<Chart | null>(null);
  if (data && data !== loadedFrom) {
    setLoadedFrom(data);
    setC({ ...EMPTY, ...data, heightRanges: data.heightRanges ?? EMPTY.heightRanges, upwardRules: data.upwardRules ?? EMPTY.upwardRules, downwardRules: data.downwardRules ?? EMPTY.downwardRules, weightThresholds: data.weightThresholds ?? EMPTY.weightThresholds });
  }

  const set = <K extends keyof Chart>(k: K, v: Chart[K]) => {
    setSaved(false);
    setC((x) => ({ ...x, [k]: v }));
  };

  const testResult = useMemo(() => {
    const h = Number(test.h);
    const w = Number(test.w);
    if (!h || !w) return null;
    try {
      const rules: SizeChartRules =
        c.method === "HEIGHT_WEIGHT"
          ? { method: "HEIGHT_WEIGHT", heightRanges: c.heightRanges!, upwardRules: c.upwardRules!, downwardRules: c.downwardRules! }
          : { method: "WEIGHT_THRESHOLD", weightThresholds: c.weightThresholds! };
      return { size: calculateSize(h, w, rules, ALL_SIZES), deviation: w - (h - 100) };
    } catch {
      return null;
    }
  }, [c, test]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const body = {
      code: c.code,
      name: c.name,
      method: c.method,
      notes: c.notes,
      ...(c.method === "HEIGHT_WEIGHT"
        ? { heightRanges: c.heightRanges, upwardRules: c.upwardRules, downwardRules: c.downwardRules, weightThresholds: null }
        : { weightThresholds: c.weightThresholds, heightRanges: null, upwardRules: null, downwardRules: null }),
    };
    try {
      if (isNew) {
        const res = await api<{ id: number }>("/admin/size-charts", { method: "POST", json: body });
        router.replace(`/admin/size-charts/${res.id}`);
      } else {
        await api(`/admin/size-charts/${id}`, { method: "PUT", json: body });
        setSaved(true);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.issues?.map((i) => i.message).join(" · ") || err.message : "Save failed");
    }
  }

  async function remove() {
    if (!confirm("Delete this size chart?")) return;
    try {
      await api(`/admin/size-charts/${id}`, { method: "DELETE" });
      router.replace("/admin/size-charts");
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!isNew && !data) return null;
  const wt = c.weightThresholds!;

  return (
    <form onSubmit={save}>
      <Link href="/admin/size-charts" className="mb-3 inline-block text-sm text-plum-soft hover:text-rose">← Size charts</Link>
      <PageHeader
        title={isNew ? "New size chart" : `Size chart ${c.code}`}
        subtitle={c.products?.length ? `Used by ${c.products.map((p) => p.code).join(", ")}` : undefined}
        actions={
          <>
            {!isNew && !c.products?.length && <button type="button" className={btn.danger} onClick={remove}>Delete</button>}
            <button className={btn.primary}>{saved ? "Saved ✓" : isNew ? "Create" : "Save"}</button>
          </>
        }
      />
      <ErrorNote error={error} />

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          <Panel>
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Code"><input className={inputCls} required value={c.code} onChange={(e) => set("code", e.target.value)} /></Field>
              <Field label="Name" className="sm:col-span-2"><input className={inputCls} required value={c.name} onChange={(e) => set("name", e.target.value)} /></Field>
              <Field label="Method" className="sm:col-span-3">
                <select className={inputCls} value={c.method} onChange={(e) => set("method", e.target.value as Chart["method"])}>
                  <option value="HEIGHT_WEIGHT">Height gives the base size, weight adjusts it (standard Excel method)</option>
                  <option value="WEIGHT_THRESHOLD">Weight threshold per height (like product 1010)</option>
                </select>
              </Field>
            </div>
          </Panel>

          {c.method === "HEIGHT_WEIGHT" ? (
            <>
              <Panel title="1. Base size from height">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs uppercase text-plum-soft"><tr><th className="pb-2">Height up to (cm)</th><th className="pb-2">Base size</th><th /></tr></thead>
                  <tbody>
                    {c.heightRanges!.map((r, i) => (
                      <tr key={i}>
                        <td className="py-1 pe-2"><input className={inputCls} placeholder="beyond" value={r.maxHeight ?? ""} onChange={(e) => set("heightRanges", c.heightRanges!.map((x, j) => (j === i ? { ...x, maxHeight: num(e.target.value) } : x)))} /></td>
                        <td className="py-1 pe-2">
                          <select className={inputCls} value={r.size} onChange={(e) => set("heightRanges", c.heightRanges!.map((x, j) => (j === i ? { ...x, size: e.target.value as SizeName } : x)))}>
                            {ALL_SIZES.map((s) => <option key={s}>{s}</option>)}
                          </select>
                        </td>
                        <td><button type="button" className="p-1 text-rose-700" onClick={() => set("heightRanges", c.heightRanges!.filter((_, j) => j !== i))}><Trash2 className="size-4" /></button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button type="button" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-rose" onClick={() => set("heightRanges", [...c.heightRanges!, { maxHeight: null, size: "M" }])}>
                  <Plus className="size-4" /> Add row
                </button>
              </Panel>
              <div className="grid gap-6 md:grid-cols-2">
                <RulesTable title="2a. Heavier than standard → size up" help="Standard weight = height − 100. Leave the last limit empty for “beyond”." rules={c.upwardRules!} onChange={(r) => set("upwardRules", r)} />
                <RulesTable title="2b. Lighter than standard → size down" help="Same, when the weight is below the standard weight." rules={c.downwardRules!} onChange={(r) => set("downwardRules", r)} />
              </div>
            </>
          ) : (
            <Panel title="Weight threshold per height">
              <div className="mb-4 grid grid-cols-2 gap-3">
                <Field label="Size below threshold">
                  <select className={inputCls} value={wt.below} onChange={(e) => set("weightThresholds", { ...wt, below: e.target.value as SizeName })}>{ALL_SIZES.map((s) => <option key={s}>{s}</option>)}</select>
                </Field>
                <Field label="Size at or above">
                  <select className={inputCls} value={wt.atOrAbove} onChange={(e) => set("weightThresholds", { ...wt, atOrAbove: e.target.value as SizeName })}>{ALL_SIZES.map((s) => <option key={s}>{s}</option>)}</select>
                </Field>
              </div>
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase text-plum-soft"><tr><th className="pb-2">Height up to (cm)</th><th className="pb-2">Weight threshold (kg)</th><th /></tr></thead>
                <tbody>
                  {wt.ranges.map((r, i) => (
                    <tr key={i}>
                      <td className="py-1 pe-2"><input className={inputCls} placeholder="beyond" value={r.maxHeight ?? ""} onChange={(e) => set("weightThresholds", { ...wt, ranges: wt.ranges.map((x, j) => (j === i ? { ...x, maxHeight: num(e.target.value) } : x)) })} /></td>
                      <td className="py-1 pe-2"><input className={inputCls} type="number" value={r.threshold} onChange={(e) => set("weightThresholds", { ...wt, ranges: wt.ranges.map((x, j) => (j === i ? { ...x, threshold: Number(e.target.value) } : x)) })} /></td>
                      <td><button type="button" className="p-1 text-rose-700" onClick={() => set("weightThresholds", { ...wt, ranges: wt.ranges.filter((_, j) => j !== i) })}><Trash2 className="size-4" /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <button type="button" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-rose" onClick={() => set("weightThresholds", { ...wt, ranges: [...wt.ranges, { maxHeight: null, threshold: 80 }] })}>
                <Plus className="size-4" /> Add row
              </button>
            </Panel>
          )}
        </div>

        <Panel title="Try it" className="h-fit lg:sticky lg:top-8">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Height (cm)"><input className={inputCls} value={test.h} onChange={(e) => setTest((t) => ({ ...t, h: e.target.value }))} /></Field>
            <Field label="Weight (kg)"><input className={inputCls} value={test.w} onChange={(e) => setTest((t) => ({ ...t, w: e.target.value }))} /></Field>
          </div>
          {testResult && (
            <div className="mt-4 rounded-xl bg-blush-light p-4 text-center">
              <div className="text-xs text-plum-soft">Recommended size</div>
              <div className="text-4xl font-bold text-rose">{testResult.size}</div>
              {c.method === "HEIGHT_WEIGHT" && (
                <div className="mt-1 text-xs text-plum-soft">
                  Standard weight {Number(test.h) - 100} kg · difference {testResult.deviation > 0 ? "+" : ""}{testResult.deviation} kg
                </div>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-plum-soft">On the shop, the result is then limited to the sizes each product actually has.</p>
        </Panel>
      </div>
    </form>
  );
}
