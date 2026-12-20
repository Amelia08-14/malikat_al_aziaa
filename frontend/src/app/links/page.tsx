import Image from "next/image";
import Link from "next/link";
import { asset } from "@/lib/paths";

const BUTTONS = [
  {
    label: "WhatsApp",
    href: "https://wa.me/971553054631",
    bg: "#25d366",
    textColor: "#fff",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
      </svg>
    ),
  },
  {
    label: "Instagram",
    href: "https://www.instagram.com/malikat_alazya/",
    bg: "#e1306c",
    textColor: "#fff",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z" />
      </svg>
    ),
  },
  {
    label: "Snapchat",
    href: "https://snapchat.com/t/zC4tDL01",
    bg: "#FFFC00",
    textColor: "#000",
    // eslint-disable-next-line @next/next/no-img-element
    icon: <img src={asset("/snapchat-logo.svg")} alt="Snapchat" width={22} height={22} style={{ borderRadius: 4 }} />,
  },
  {
    label: "TikTok",
    href: "https://www.tiktok.com/@malikat_alazya",
    bg: "#010101",
    textColor: "#fff",
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
        <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-2.88 2.5 2.89 2.89 0 01-2.89-2.89 2.89 2.89 0 012.89-2.89c.28 0 .54.04.79.1V9.01a6.33 6.33 0 00-.79-.05 6.34 6.34 0 00-6.34 6.34 6.34 6.34 0 006.34 6.34 6.34 6.34 0 006.33-6.34V8.69a8.27 8.27 0 004.84 1.56V6.79a4.85 4.85 0 01-1.07-.1z" />
      </svg>
    ),
  },
];

// Page de liens pour la bio Instagram / TikTok (ancienne page d'accueil)
export default function LinksPage() {
  return (
    <main
      dir="rtl"
      className="min-h-screen flex flex-col items-center justify-center px-6 py-16"
      style={{ background: "#f9a8c9" }}
    >
      {/* Card */}
      <div
        className="flex flex-col items-center text-center max-w-sm w-full rounded-3xl px-8 py-12"
        style={{
          background: "#fff",
          boxShadow: "0 8px 40px rgba(199,74,133,0.18)",
        }}
      >
        {/* Logo */}
        <div className="mb-6">
          <Image
            src={asset("/logo.png")}
            alt="ملكة الأزياء"
            width={140}
            height={140}
            className="object-contain"
            priority
          />
        </div>

        {/* Tagline */}
        <h1
          className="text-xl font-bold mb-6"
          style={{ color: "#c7456c", fontFamily: "var(--font-somar)" }}
        >
          ثقتج تبدأ من هنا
        </h1>

        {/* Social buttons */}
        <div className="flex flex-col gap-3 w-full mb-4">
          {BUTTONS.map(({ label, href, bg, textColor, icon }) => (
            <a
              key={label}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-3 px-5 py-3.5 rounded-2xl font-semibold text-sm transition-all duration-200 hover:opacity-90 active:scale-95"
              style={{
                background: bg,
                color: textColor,
                boxShadow: "0 2px 10px rgba(0,0,0,0.12)",
                fontFamily: "var(--font-somar)",
              }}
            >
              {icon}
              <span>{label}</span>
            </a>
          ))}
        </div>

        {/* Divider */}
        <div className="w-full h-px mb-4" style={{ background: "#f9a8c9" }} />

        {/* Fitting room CTA */}
        <Link
          href="/ar/shop"
          className="flex items-center justify-center gap-2 w-full px-5 py-4 rounded-2xl font-bold text-base text-white transition-all duration-200 hover:opacity-90 active:scale-95"
          style={{
            background: "#c7456c",
            boxShadow: "0 4px 18px rgba(199,69,108,0.35)",
            fontFamily: "var(--font-somar)",
          }}
        >
          <span className="text-xl">🛍️</span>
          تسوقي واعرفي مقاسج
        </Link>
      </div>

      <p
        className="mt-8 text-xs"
        style={{ color: "#c7456c99", fontFamily: "var(--font-somar)" }}
      >
        © 2026 ملكة الأزياء
      </p>
    </main>
  );
}
