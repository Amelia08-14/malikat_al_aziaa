import type { Metadata } from "next";
import { fontVars } from "@/lib/fonts";
import "../globals.css";
import { asset } from "@/lib/paths";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: "ملكة الأزياء - Malikat Al Azya",
  description: "ثقتج تبدأ من هنا",
  icons: { icon: [{ url: asset("/favicon.ico"), sizes: "any" }, { url: asset("/favicon.png"), type: "image/png" }], apple: asset("/logo.png") },
  openGraph: { images: [asset("/logo-horizontal.png")] },
};

export default function LinksLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body className={`${fontVars} antialiased`}>{children}</body>
    </html>
  );
}
