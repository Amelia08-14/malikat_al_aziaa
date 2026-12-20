import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { routing } from "@/i18n/routing";
import { fontVars } from "@/lib/fonts";
import { getSettings } from "@/lib/api";
import { ShopProvider } from "@/components/shop/ShopProvider";
import { Header } from "@/components/shop/Header";
import { Footer } from "@/components/shop/Footer";
import { CartDrawer } from "@/components/shop/CartDrawer";
import { WhatsAppButton } from "@/components/shop/WhatsAppButton";
import "../globals.css";
import { asset } from "@/lib/paths";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: t("title"), template: `%s | ${locale === "ar" ? "ملكة الأزياء" : "Malikat Al Azya"}` },
    description: t("description"),
    icons: { icon: [{ url: asset("/favicon.ico"), sizes: "any" }, { url: asset("/favicon.png"), type: "image/png" }], apple: asset("/logo.png") },
    openGraph: { title: t("title"), description: t("description"), images: [asset("/logo-horizontal.png")], locale: locale === "ar" ? "ar_AE" : "en_AE" },
    alternates: { languages: { ar: "/ar", en: "/en" } },
  };
}

export default async function LocaleLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const settings = await getSettings();

  return (
    <html lang={locale} dir={locale === "ar" ? "rtl" : "ltr"}>
      <body className={`${fontVars} min-h-dvh antialiased`} suppressHydrationWarning>
        <NextIntlClientProvider>
          <ShopProvider settings={settings}>
            <Header />
            <main className="min-h-[60vh]">{children}</main>
            <Footer settings={settings} />
            <CartDrawer />
            <WhatsAppButton />
          </ShopProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
