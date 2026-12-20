"use client";
// Cadre du back-office : vérifie la session, menu latéral (tiroir sur mobile).
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState } from "react";
import { BarChart3, ExternalLink, LogOut, Menu, Package, Percent, Ruler, Settings, ShoppingCart, Truck, Users, X } from "lucide-react";
import { api, ApiError } from "@/lib/client";
import { asset } from "@/lib/paths";

interface AdminUser { id: number; email: string; name: string }
const AdminCtx = createContext<AdminUser | null>(null);
export const useAdminUser = () => useContext(AdminCtx);

const NAV = [
  { href: "/admin", label: "Dashboard", icon: BarChart3 },
  { href: "/admin/orders", label: "Orders", icon: ShoppingCart },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/size-charts", label: "Size charts", icon: Ruler },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/promos", label: "Promo codes", icon: Percent },
  { href: "/admin/shipping", label: "Shipping zones", icon: Truck },
  { href: "/admin/settings", label: "Settings", icon: Settings },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AdminUser | null>(null);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState(false);
  const isLogin = pathname === "/admin/login";
  const needsCheck = !isLogin && !user;

  // Session vérifiée une fois ; retour au login seulement si elle est refusée (401),
  // pas si l'API est momentanément injoignable.
  useEffect(() => {
    if (!needsCheck) return;
    api<AdminUser>("/admin/me")
      .then((u) => {
        setUser(u);
        setOffline(false);
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 401) router.replace(`/admin/login?next=${encodeURIComponent(pathname)}`);
        else setOffline(true);
      });
  }, [needsCheck, attempt, router, pathname]);

  // Menu mobile refermé à chaque changement de page
  const [menuPath, setMenuPath] = useState(pathname);
  if (menuPath !== pathname) {
    setMenuPath(pathname);
    setOpen(false);
  }

  if (isLogin) return <>{children}</>;
  if (!user) {
    return (
      <div className="grid min-h-dvh place-items-center text-sm text-plum-soft">
        {offline ? (
          <div className="space-y-3 text-center">
            <p>The server is not responding.</p>
            <button className="rounded-lg border border-line bg-white px-4 py-2 font-semibold text-plum" onClick={() => setAttempt((n) => n + 1)}>Try again</button>
          </div>
        ) : (
          "Loading…"
        )}
      </div>
    );
  }

  const isActive = (href: string) => (href === "/admin" ? pathname === "/admin" : pathname.startsWith(href));

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {NAV.map(({ href, label, icon: Icon }) => (
        <Link
          key={href}
          href={href}
          className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${isActive(href) ? "bg-blush-light text-rose" : "text-plum-soft hover:bg-sand hover:text-plum"}`}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
      <div className="mt-auto space-y-1 border-t border-line pt-3">
        <a href={asset("/ar")} target="_blank" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-plum-soft hover:bg-sand">
          <ExternalLink className="size-4" /> View shop
        </a>
        <button
          onClick={async () => {
            await api("/admin/logout", { method: "POST" }).catch(() => undefined);
            setUser(null);
            router.replace("/admin/login");
          }}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold text-plum-soft hover:bg-sand"
        >
          <LogOut className="size-4" /> Sign out
        </button>
        <p className="truncate px-3 pt-2 text-xs text-plum-soft">{user.email}</p>
      </div>
    </nav>
  );

  return (
    <AdminCtx.Provider value={user}>
      <div className="flex min-h-dvh bg-[#faf7f6]">
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-e border-line bg-white p-4 lg:flex">
          <Image src={asset("/logo-web.png")} alt="Malikat Al Azya" width={480} height={302} className="mb-6 h-14 w-auto self-start" />
          {nav}
        </aside>

        {open && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <button className="absolute inset-0 bg-plum/40" onClick={() => setOpen(false)} aria-label="Close menu" />
            <aside className="absolute inset-y-0 start-0 flex w-64 flex-col bg-white p-4">
              <button onClick={() => setOpen(false)} className="mb-4 self-end p-1" aria-label="Close menu"><X className="size-5" /></button>
              {nav}
            </aside>
          </div>
        )}

        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
            <button onClick={() => setOpen(true)} aria-label="Menu"><Menu className="size-6" /></button>
            <span className="font-bold">Malikat Admin</span>
          </header>
          <main className="mx-auto max-w-6xl p-4 md:p-8">{children}</main>
        </div>
      </div>
    </AdminCtx.Provider>
  );
}
