"use client";
import { useState } from "react";
import { api, ApiError } from "@/lib/client";
import { btn, ErrorNote, Field, inputCls, PageHeader, Panel, useAdmin } from "@/components/admin/ui";

type Settings = Record<string, string>;

const FIELDS: Array<{ key: string; label: string; hint?: string; dir?: "rtl" }> = [
  { key: "whatsapp", label: "WhatsApp number", hint: "International format without +, e.g. 971553054631" },
  { key: "email", label: "Contact email" },
  { key: "instagram", label: "Instagram URL" },
  { key: "tiktok", label: "TikTok URL" },
  { key: "snapchat", label: "Snapchat URL" },
  { key: "announcementAr", label: "Top banner (Arabic)", dir: "rtl" },
  { key: "announcementEn", label: "Top banner (English)" },
  { key: "trn", label: "Tax registration number (TRN)", hint: "Shown in the footer when filled in" },
];

export default function SettingsPage() {
  const { data, error } = useAdmin<Settings>("/settings");
  const [form, setForm] = useState<Settings>({});
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pw, setPw] = useState({ current: "", next: "" });
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  // Formulaire réinitialisé quand les données arrivent
  const [loadedFrom, setLoadedFrom] = useState<Settings | null>(null);
  if (data && data !== loadedFrom) {
    setLoadedFrom(data);
    setForm(Object.fromEntries(FIELDS.map((f) => [f.key, (data[f.key] as string) ?? ""])));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaveError(null);
    try {
      await api("/admin/settings", { method: "PUT", json: form });
      setSaved(true);
      setTimeout(() => setSaved(false), 1500);
    } catch (err) {
      setSaveError((err as Error).message);
    }
  }

  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    try {
      await api("/admin/me/password", { method: "PUT", json: pw });
      setPw({ current: "", next: "" });
      setPwMsg("Password changed");
    } catch (err) {
      setPwMsg(err instanceof ApiError && err.code === "VALIDATION" ? "The new password needs at least 10 characters" : (err as Error).message);
    }
  }

  return (
    <>
      <PageHeader title="Settings" />
      <ErrorNote error={error || saveError} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Panel title="Shop">
          <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <Field key={f.key} label={f.label} hint={f.hint}>
                <input className={inputCls} dir={f.dir} value={form[f.key] ?? ""} onChange={(e) => setForm((s) => ({ ...s, [f.key]: e.target.value }))} />
              </Field>
            ))}
            <div className="sm:col-span-2">
              <button className={btn.primary}>{saved ? "Saved ✓" : "Save settings"}</button>
            </div>
          </form>
        </Panel>
        <Panel title="My password" className="h-fit">
          <form onSubmit={changePassword} className="space-y-3">
            <Field label="Current password"><input className={inputCls} type="password" autoComplete="current-password" required value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} /></Field>
            <Field label="New password" hint="At least 10 characters"><input className={inputCls} type="password" autoComplete="new-password" required minLength={10} value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} /></Field>
            {pwMsg && <p className="text-sm font-semibold text-plum">{pwMsg}</p>}
            <button className={btn.secondary}>Change password</button>
          </form>
        </Panel>
      </div>
    </>
  );
}
