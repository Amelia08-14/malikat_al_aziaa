import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { PublicSettings } from "@/lib/types";
import { asset } from "@/lib/paths";

export async function Footer({ settings }: { settings: PublicSettings }) {
  const t = await getTranslations("footer");
  const tn = await getTranslations("nav");
  const tc = await getTranslations("common");

  const social = [
    { label: "Instagram", href: settings.instagram },
    { label: "TikTok", href: settings.tiktok },
    { label: "Snapchat", href: settings.snapchat },
  ].filter((s) => s.href);

  return (
    <footer className="mt-20 border-t border-line bg-sand/60">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 md:grid-cols-4">
        <div className="md:col-span-2">
          <Image src={asset("/logo-web.png")} alt={tc("brand")} width={480} height={302} className="mb-4 h-14 w-auto" />
          <p className="max-w-sm text-sm leading-relaxed text-plum-soft">{t("about")}</p>
          <p className="mt-3 text-xs text-plum-soft">{tc("vatIncluded")}</p>
        </div>
        <div>
          <h3 className="mb-3 font-display text-lg">{t("help")}</h3>
          <ul className="space-y-2 text-sm text-plum-soft">
            <li><Link href="/shipping-returns" className="hover:text-rose">{t("shipping")}</Link></li>
            <li><Link href="/track" className="hover:text-rose">{tn("track")}</Link></li>
            <li><Link href="/contact" className="hover:text-rose">{tn("contact")}</Link></li>
            <li><Link href="/terms" className="hover:text-rose">{t("terms")}</Link></li>
            <li><Link href="/privacy" className="hover:text-rose">{t("privacy")}</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="mb-3 font-display text-lg">{t("follow")}</h3>
          <ul className="space-y-2 text-sm text-plum-soft">
            {social.map((s) => (
              <li key={s.label}>
                <a href={s.href!} target="_blank" rel="noopener noreferrer" className="hover:text-rose">{s.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-line py-5 text-center text-xs text-plum-soft">
        {t("rights", { year: new Date().getFullYear() })}
        {settings.trn && <span className="mx-2">• {t("trn", { trn: settings.trn })}</span>}
      </div>
    </footer>
  );
}
