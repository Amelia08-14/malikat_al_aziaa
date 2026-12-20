"use client";
// Petits composants partagés du back-office.
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";

export const aed = (n: number | null | undefined) =>
  n == null ? "—" : `AED ${n.toLocaleString("en-AE", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

export const date = (d: string | Date | null | undefined, withTime = false) =>
  d
    ? new Date(d).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
        timeZone: "Asia/Dubai",
      })
    : "—";

/** Charge une ressource de l'API admin ; `reload()` pour rafraîchir. */
export function useAdmin<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const reload = useCallback(async () => {
    if (!path) return;
    setLoading(true);
    try {
      setData(await api<T>(`/admin${path}`));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [path]);
  useEffect(() => {
    reload();
  }, [reload]);
  return { data, setData, error, loading, reload };
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-bold text-plum">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-plum-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Panel({ title, children, className = "", actions }: { title?: string; children: React.ReactNode; className?: string; actions?: React.ReactNode }) {
  return (
    <section className={`rounded-2xl border border-line bg-white p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {title && <h2 className="font-bold text-plum">{title}</h2>}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

const STATUS_STYLE: Record<string, string> = {
  NEW: "bg-gray-100 text-gray-600",
  PAID: "bg-blue-50 text-blue-700",
  PREPARING: "bg-amber-50 text-amber-700",
  SHIPPED: "bg-violet-50 text-violet-700",
  DELIVERED: "bg-emerald-50 text-emerald-700",
  CANCELLED: "bg-gray-100 text-gray-500",
  REFUNDED: "bg-rose-50 text-rose-700",
  ACTIVE: "bg-emerald-50 text-emerald-700",
  DRAFT: "bg-gray-100 text-gray-600",
  ARCHIVED: "bg-gray-100 text-gray-400",
};

export const STATUS_LABEL: Record<string, string> = {
  NEW: "Awaiting payment",
  PAID: "Paid",
  PREPARING: "Preparing",
  SHIPPED: "Shipped",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  REFUNDED: "Refunded",
  ACTIVE: "Published",
  DRAFT: "Draft",
  ARCHIVED: "Archived",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[status] ?? "bg-gray-100"}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

export function Field({ label, hint, children, className = "" }: { label: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-plum-soft">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-plum-soft">{hint}</span>}
    </label>
  );
}

export const inputCls =
  "w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-plum outline-none transition focus:border-rose focus:ring-2 focus:ring-blush/40";

/** Champ sans largeur imposée, pour les cellules de tableau (ajouter w-16, w-24…) */
export const cellInput = inputCls.replace("w-full ", "");

export const btn = {
  primary: "inline-flex items-center justify-center gap-2 rounded-lg bg-rose px-4 py-2 text-sm font-semibold text-white hover:bg-rose-dark disabled:opacity-50",
  secondary: "inline-flex items-center justify-center gap-2 rounded-lg border border-line bg-white px-4 py-2 text-sm font-semibold text-plum hover:border-rose hover:text-rose disabled:opacity-50",
  danger: "inline-flex items-center justify-center gap-2 rounded-lg border border-rose-200 bg-white px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50",
};

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line bg-white p-10 text-center text-sm text-plum-soft">{children}</div>;
}

export function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null;
  return <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">{error}</p>;
}
