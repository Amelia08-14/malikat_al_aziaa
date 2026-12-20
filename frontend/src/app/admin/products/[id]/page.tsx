"use client";
// Fiche produit admin : textes AR/EN, prix, statut, tableau de tailles,
// tailles (SKU, stock, mesures) et photos par glisser-déposer.
import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, ImagePlus, Plus, Trash2 } from "lucide-react";
import { api, ApiError } from "@/lib/client";
import { ALL_SIZES } from "@/lib/sizeCalc";
import { btn, cellInput, ErrorNote, Field, inputCls, PageHeader, Panel, useAdmin } from "@/components/admin/ui";
import { asset } from "@/lib/paths";

interface MeasurementDef { key: string; labelAr: string; labelEn: string }
interface VariantRow {
  id?: number;
  size: string;
  sizeNumber: string | null;
  label: string | null;
  sku: string;
  stock: number;
  measurements: Record<string, number> | null;
  isActive: boolean;
}
interface ProductForm {
  code: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string | null;
  descriptionEn: string | null;
  noteAr: string | null;
  noteEn: string | null;
  price: number;
  compareAtPrice: number | null;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isFeatured: boolean;
  measurementDefs: MeasurementDef[];
  categoryId: number;
  sizeChartId: number | null;
  variants: VariantRow[];
}
interface Image { id: number; sm: string; md: string }

const EMPTY: ProductForm = {
  code: "",
  slug: "",
  nameAr: "",
  nameEn: "",
  descriptionAr: "",
  descriptionEn: "",
  noteAr: "",
  noteEn: "",
  price: 0,
  compareAtPrice: null,
  status: "DRAFT",
  isFeatured: false,
  measurementDefs: [
    { key: "waist", labelAr: "الخصر", labelEn: "Waist" },
    { key: "hips", labelAr: "الورك", labelEn: "Hips" },
  ],
  categoryId: 0,
  sizeChartId: null,
  variants: [],
};

const SIZE_NUMBERS: Record<string, string> = { XS: "30", S: "32", M: "34", L: "36", XL: "38", "2XL": "40", "3XL": "42", "4XL": "44", "5XL": "46", "6XL": "48" };

export default function ProductEditor({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const isNew = id === "new";
  const router = useRouter();
  const { data: loaded } = useAdmin<ProductForm & { id: number; images: Image[] }>(isNew ? null : `/products/${id}`);
  const { data: categories } = useAdmin<Array<{ id: number; nameEn: string }>>("/categories");
  const { data: charts } = useAdmin<Array<{ id: number; code: string; name: string }>>("/size-charts");
  const [form, setForm] = useState<ProductForm>(EMPTY);
  const [images, setImages] = useState<Image[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (loaded) {
      setForm({ ...EMPTY, ...loaded, measurementDefs: loaded.measurementDefs ?? [] });
      setImages(loaded.images);
    }
  }, [loaded]);
  useEffect(() => {
    if (isNew && categories?.length && !form.categoryId) setForm((f) => ({ ...f, categoryId: categories[0].id }));
  }, [isNew, categories, form.categoryId]);

  const set = <K extends keyof ProductForm>(k: K, v: ProductForm[K]) => {
    setSaved(false);
    setForm((f) => ({ ...f, [k]: v }));
  };
  const setVariant = (i: number, patch: Partial<VariantRow>) =>
    set("variants", form.variants.map((v, j) => (j === i ? { ...v, ...patch } : v)));

  const unusedSizes = ALL_SIZES.filter((s) => !form.variants.some((v) => v.size === s));
  const addSize = (size: string) =>
    set("variants", [
      ...form.variants,
      { size, sizeNumber: SIZE_NUMBERS[size] ?? null, label: null, sku: `MAA-${form.code || "NEW"}-${size}`, stock: 0, measurements: {}, isActive: true },
    ].sort((a, b) => ALL_SIZES.indexOf(a.size as never) - ALL_SIZES.indexOf(b.size as never)));

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const body = {
        ...form,
        slug: form.slug || `shapewear-${form.code}`.toLowerCase().replace(/[^a-z0-9-]/g, "-"),
        price: Number(form.price),
        compareAtPrice: form.compareAtPrice ? Number(form.compareAtPrice) : null,
        variants: form.variants.map((v) => ({ ...v, stock: Number(v.stock), sizeNumber: v.sizeNumber || null, label: v.label || null })),
      };
      if (isNew) {
        const res = await api<{ id: number }>("/admin/products", { method: "POST", json: body });
        router.replace(`/admin/products/${res.id}`);
      } else {
        await api(`/admin/products/${id}`, { method: "PUT", json: body });
        setSaved(true);
      }
    } catch (e) {
      setError(e instanceof ApiError ? (e.code === "DUPLICATE" ? "This code, slug or SKU is already used by another product." : e.issues?.map((i) => `${i.path.join(".")}: ${i.message}`).join(" · ") || e.message) : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function upload(files: FileList | File[]) {
    if (isNew || !files.length) return;
    setUploading(true);
    setError(null);
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append("files", f));
    try {
      const res = await fetch(asset(`/api/admin/products/${id}/images`), { method: "POST", body: fd, credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setImages((prev) => [...prev, ...data]);
    } catch (e) {
      setError((e as Error).message || "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  async function moveImage(i: number, dir: -1 | 1) {
    const next = [...images];
    const j = i + dir;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    setImages(next);
    await api(`/admin/products/${id}/images/order`, { method: "PUT", json: { ids: next.map((x) => x.id) } });
  }

  async function removeImage(imageId: number) {
    if (!confirm("Delete this photo?")) return;
    await api(`/admin/images/${imageId}`, { method: "DELETE" });
    setImages((prev) => prev.filter((x) => x.id !== imageId));
  }

  async function removeProduct() {
    if (!confirm("Delete this product? If it was already ordered it will be archived instead.")) return;
    await api(`/admin/products/${id}`, { method: "DELETE" });
    router.replace("/admin/products");
  }

  if (!isNew && !loaded) return null;

  return (
    <form onSubmit={save}>
      <Link href="/admin/products" className="mb-3 inline-block text-sm text-plum-soft hover:text-rose">← Products</Link>
      <PageHeader
        title={isNew ? "New product" : form.nameEn || form.code}
        subtitle={!isNew && <a href={asset(`/ar/products/${form.slug}`)} target="_blank" className="text-rose">View in shop →</a>}
        actions={
          <>
            {!isNew && <button type="button" className={btn.danger} onClick={removeProduct}><Trash2 className="size-4" /> Delete</button>}
            <button className={btn.primary} disabled={saving}>{saving ? "Saving…" : saved ? "Saved ✓" : isNew ? "Create product" : "Save"}</button>
          </>
        }
      />
      <ErrorNote error={error} />

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Panel title="Photos">
            {isNew ? (
              <p className="text-sm text-plum-soft">Create the product first, then add photos.</p>
            ) : (
              <>
                <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
                  {images.map((img, i) => (
                    <div key={img.id} className="group relative overflow-hidden rounded-xl border border-line">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.sm} alt="" className="aspect-[4/5] w-full object-cover" />
                      {i === 0 && <span className="absolute left-1.5 top-1.5 rounded bg-plum px-1.5 py-0.5 text-[10px] font-bold text-white">MAIN</span>}
                      <div className="absolute inset-x-0 bottom-0 flex justify-between bg-white/90 p-1 opacity-100 sm:opacity-0 sm:group-hover:opacity-100">
                        <button type="button" onClick={() => moveImage(i, -1)} className="p-1" aria-label="Move left"><ArrowLeft className="size-4" /></button>
                        <button type="button" onClick={() => removeImage(img.id)} className="p-1 text-rose-700" aria-label="Delete"><Trash2 className="size-4" /></button>
                        <button type="button" onClick={() => moveImage(i, 1)} className="p-1" aria-label="Move right"><ArrowRight className="size-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOver(true);
                  }}
                  onDragLeave={() => setDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragOver(false);
                    upload(e.dataTransfer.files);
                  }}
                  onClick={() => fileRef.current?.click()}
                  className={`mt-3 flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center text-sm transition ${dragOver ? "border-rose bg-blush-light" : "border-line hover:border-rose"}`}
                >
                  <ImagePlus className="size-6 text-rose" />
                  <span className="font-semibold">{uploading ? "Uploading…" : "Drop photos here or click to choose"}</span>
                  <span className="text-xs text-plum-soft">JPEG, PNG or WebP · converted to WebP automatically</span>
                  <input ref={fileRef} type="file" multiple accept="image/*" className="hidden" onChange={(e) => e.target.files && upload(e.target.files)} />
                </div>
              </>
            )}
          </Panel>

          <Panel title="Text">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Name (English)"><input className={inputCls} required value={form.nameEn} onChange={(e) => set("nameEn", e.target.value)} /></Field>
              <Field label="Name (Arabic)"><input className={inputCls} dir="rtl" required value={form.nameAr} onChange={(e) => set("nameAr", e.target.value)} /></Field>
              <Field label="Description (English)"><textarea className={`${inputCls} min-h-32`} value={form.descriptionEn ?? ""} onChange={(e) => set("descriptionEn", e.target.value)} /></Field>
              <Field label="Description (Arabic)"><textarea className={`${inputCls} min-h-32`} dir="rtl" value={form.descriptionAr ?? ""} onChange={(e) => set("descriptionAr", e.target.value)} /></Field>
              <Field label="Size note (English)" hint="Shown under the sizes, e.g. 32/34 = S/M"><input className={inputCls} value={form.noteEn ?? ""} onChange={(e) => set("noteEn", e.target.value)} /></Field>
              <Field label="Size note (Arabic)"><input className={inputCls} dir="rtl" value={form.noteAr ?? ""} onChange={(e) => set("noteAr", e.target.value)} /></Field>
            </div>
          </Panel>

          <Panel
            title="Sizes, stock & measurements"
            actions={
              unusedSizes.length > 0 && (
                <select className={`${inputCls} w-auto`} value="" onChange={(e) => e.target.value && addSize(e.target.value)}>
                  <option value="">+ Add size</option>
                  {unusedSizes.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              )
            }
          >
            <div className="mb-4">
              <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-plum-soft">Measurement columns (cm)</span>
              <div className="space-y-2">
                {form.measurementDefs.map((d, i) => (
                  <div key={i} className="flex gap-2">
                    <input className={inputCls} placeholder="key (e.g. waist)" value={d.key} onChange={(e) => set("measurementDefs", form.measurementDefs.map((x, j) => (j === i ? { ...x, key: e.target.value.replace(/\s/g, "") } : x)))} />
                    <input className={inputCls} placeholder="English label" value={d.labelEn} onChange={(e) => set("measurementDefs", form.measurementDefs.map((x, j) => (j === i ? { ...x, labelEn: e.target.value } : x)))} />
                    <input className={inputCls} dir="rtl" placeholder="Arabic label" value={d.labelAr} onChange={(e) => set("measurementDefs", form.measurementDefs.map((x, j) => (j === i ? { ...x, labelAr: e.target.value } : x)))} />
                    <button type="button" className="px-2 text-rose-700" onClick={() => set("measurementDefs", form.measurementDefs.filter((_, j) => j !== i))} aria-label="Remove column"><Trash2 className="size-4" /></button>
                  </div>
                ))}
                <button type="button" className="inline-flex items-center gap-1 text-sm font-semibold text-rose" onClick={() => set("measurementDefs", [...form.measurementDefs, { key: "", labelAr: "", labelEn: "" }])}>
                  <Plus className="size-4" /> Add column
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-plum-soft">
                  <tr>
                    <th className="py-2 pe-2">Size</th>
                    <th className="py-2 pe-2">Label</th>
                    <th className="py-2 pe-2">Number</th>
                    <th className="py-2 pe-2">SKU</th>
                    <th className="py-2 pe-2">Stock</th>
                    {form.measurementDefs.map((d) => <th key={d.key} className="py-2 pe-2">{d.labelEn || d.key}</th>)}
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {form.variants.map((v, i) => (
                    <tr key={v.size} className={`border-t border-line ${v.isActive ? "" : "opacity-40"}`}>
                      <td className="py-2 pe-2 font-bold">{v.size}</td>
                      <td className="py-2 pe-2"><input className={`${cellInput} w-20`} placeholder={v.size} value={v.label ?? ""} onChange={(e) => setVariant(i, { label: e.target.value })} /></td>
                      <td className="py-2 pe-2"><input className={`${cellInput} w-20`} value={v.sizeNumber ?? ""} onChange={(e) => setVariant(i, { sizeNumber: e.target.value })} /></td>
                      <td className="py-2 pe-2"><input className={`${cellInput} w-36`} value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value })} /></td>
                      <td className="py-2 pe-2"><input className={`${cellInput} w-20 font-bold`} type="number" min={0} value={v.stock} onChange={(e) => setVariant(i, { stock: Number(e.target.value) })} /></td>
                      {form.measurementDefs.map((d) => (
                        <td key={d.key} className="py-2 pe-2">
                          <input
                            className={`${cellInput} w-16`}
                            inputMode="decimal"
                            value={v.measurements?.[d.key] ?? ""}
                            onChange={(e) => {
                              const m = { ...(v.measurements ?? {}) };
                              if (e.target.value === "") delete m[d.key];
                              else m[d.key] = Number(e.target.value);
                              setVariant(i, { measurements: m });
                            }}
                          />
                        </td>
                      ))}
                      <td className="py-2">
                        <button type="button" className="p-1 text-rose-700" onClick={() => set("variants", form.variants.filter((_, j) => j !== i))} aria-label="Remove size"><Trash2 className="size-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!form.variants.length && <p className="py-4 text-sm text-plum-soft">No sizes yet — add one with the menu above.</p>}
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Status">
            <div className="space-y-4">
              <Field label="Visibility">
                <select className={inputCls} value={form.status} onChange={(e) => set("status", e.target.value as ProductForm["status"])}>
                  <option value="DRAFT">Draft (hidden)</option>
                  <option value="ACTIVE">Published</option>
                  <option value="ARCHIVED">Archived</option>
                </select>
              </Field>
              <label className="flex items-center gap-2 text-sm font-semibold">
                <input type="checkbox" className="size-4 accent-rose" checked={form.isFeatured} onChange={(e) => set("isFeatured", e.target.checked)} />
                Show in “Best sellers” on the home page
              </label>
            </div>
          </Panel>
          <Panel title="Price (AED, VAT included)">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Price"><input className={inputCls} type="number" min={0} step="0.01" required value={form.price} onChange={(e) => set("price", Number(e.target.value))} /></Field>
              <Field label="Was (optional)"><input className={inputCls} type="number" min={0} step="0.01" value={form.compareAtPrice ?? ""} onChange={(e) => set("compareAtPrice", e.target.value ? Number(e.target.value) : null)} /></Field>
            </div>
          </Panel>
          <Panel title="Organisation">
            <div className="space-y-4">
              <Field label="Reference code"><input className={inputCls} required value={form.code} onChange={(e) => set("code", e.target.value)} /></Field>
              <Field label="URL slug" hint="Letters, numbers and dashes"><input className={inputCls} value={form.slug} placeholder={`shapewear-${form.code}`} onChange={(e) => set("slug", e.target.value.toLowerCase())} /></Field>
              <Field label="Category">
                <select className={inputCls} value={form.categoryId} onChange={(e) => set("categoryId", Number(e.target.value))}>
                  {categories?.map((c) => <option key={c.id} value={c.id}>{c.nameEn}</option>)}
                </select>
              </Field>
              <Field label="Size chart" hint="Used by “Find my size”">
                <select className={inputCls} value={form.sizeChartId ?? ""} onChange={(e) => set("sizeChartId", e.target.value ? Number(e.target.value) : null)}>
                  <option value="">None</option>
                  {charts?.map((c) => <option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
                </select>
              </Field>
            </div>
          </Panel>
        </div>
      </div>
    </form>
  );
}
