"use client";
// En-tête : logo au centre, navigation d'un côté, compte / panier de l'autre.
import Image from "next/image";
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Menu, ShoppingBag, User, X } from "lucide-react";
import { Link, usePathname } from "@/i18n/navigation";
import { asset } from "@/lib/paths";
import { useShop } from "./ShopProvider";

export function Header() {
  const t = useTranslations("nav");
  const tc = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const { cartCount, setCartOpen, settings } = useShop();
  const [menuOpen, setMenuOpen] = useState(false);
  const other = locale === "ar" ? "en" : "ar";
  const announcement = locale === "ar" ? settings.announcementAr : settings.announcementEn;

  const links = [
    { href: "/shop", label: t("shop") },
    { href: "/track", label: t("track") },
    { href: "/contact", label: t("contact") },
  ] as const;

  return (
    <>
      {announcement && (
        <div className="bg-plum px-4 py-2 text-center text-[11px] tracking-wide text-blush-light">{announcement}</div>
      )}
      <header className="sticky top-0 z-40 border-b border-line/60 bg-ivory/85 backdrop-blur-md">
        <div className="mx-auto grid h-16 max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 md:h-20 md:px-6">
          <div className="flex items-center gap-7">
            <button className="-ms-2 grid size-11 place-items-center md:hidden" aria-label={t("menu")} onClick={() => setMenuOpen(true)}>
              <Menu className="size-6" strokeWidth={1.5} />
            </button>
            <nav className="hidden items-center gap-7 md:flex">
              {links.map((l) => (
                <Link key={l.href} href={l.href} className={`text-sm transition hover:text-rose ${pathname.startsWith(l.href) ? "text-rose" : "text-plum"}`}>
                  {l.label}
                </Link>
              ))}
            </nav>
          </div>

          <Link href="/" aria-label={tc("brand")}>
            <Image src={asset("/logo-web.png")} alt={tc("brand")} width={480} height={302} className="h-11 w-auto md:h-14" priority />
          </Link>

          <div className="flex items-center justify-end gap-1">
            <Link href={pathname} locale={other} className="hidden px-3 py-2 text-sm text-plum-soft hover:text-rose sm:block">
              {tc("language")}
            </Link>
            <Link href="/account" className="grid size-11 place-items-center rounded-full hover:bg-sand" aria-label={t("account")}>
              <User className="size-5" strokeWidth={1.5} />
            </Link>
            <button onClick={() => setCartOpen(true)} className="relative -me-2 grid size-11 place-items-center rounded-full hover:bg-sand" aria-label={t("cart")}>
              <ShoppingBag className="size-5" strokeWidth={1.5} />
              {cartCount > 0 && (
                <span className="absolute top-1 end-1 grid min-w-[18px] place-items-center rounded-full bg-rose px-1 text-[10px] font-bold leading-[18px] text-white">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div className="fixed inset-0 z-[60] md:hidden">
          <button className="absolute inset-0 bg-plum/40" aria-label={tc("close")} onClick={() => setMenuOpen(false)} />
          <div className="absolute inset-y-0 start-0 flex w-[82%] max-w-xs flex-col bg-ivory p-6 shadow-2xl">
            <div className="mb-8 flex items-center justify-between">
              <Image src={asset("/logo-web.png")} alt={tc("brand")} width={480} height={302} className="h-11 w-auto" />
              <button className="grid size-10 place-items-center rounded-full hover:bg-sand" onClick={() => setMenuOpen(false)} aria-label={tc("close")}>
                <X className="size-5" />
              </button>
            </div>
            <nav className="flex flex-col">
              {[{ href: "/", label: t("home") }, ...links, { href: "/account", label: t("account") }].map((l) => (
                <Link key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="border-b border-line py-4 font-display text-xl text-plum">
                  {l.label}
                </Link>
              ))}
            </nav>
            <Link href={pathname} locale={other} onClick={() => setMenuOpen(false)} className="btn-outline mt-auto">
              {tc("language")}
            </Link>
          </div>
        </div>
      )}
    </>
  );
}
