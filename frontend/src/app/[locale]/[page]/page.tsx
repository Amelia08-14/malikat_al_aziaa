import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Mail } from "lucide-react";
import { INFO_PAGES } from "@/content/pages";
import { getSettings } from "@/lib/api";
import { whatsappLink } from "@/lib/format";
import { WhatsAppIcon } from "@/components/shop/WhatsAppButton";

type Params = Promise<{ locale: string; page: string }>;

function load(page: string, locale: string) {
  const entry = INFO_PAGES[page as keyof typeof INFO_PAGES];
  return entry?.[locale as "ar" | "en"] ?? null;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, page } = await params;
  const content = load(page, locale);
  return content ? { title: content.title } : {};
}

// Pages d'information : livraison & retours, contact, CGV, confidentialité
export default async function InfoPage({ params }: { params: Params }) {
  const { locale, page } = await params;
  setRequestLocale(locale);
  const content = load(page, locale);
  if (!content) notFound();
  const tw = await getTranslations("whatsapp");
  const settings = page === "contact" ? await getSettings() : null;
  const wa = settings ? whatsappLink(settings.whatsapp, tw("message")) : null;

  return (
    <article className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="font-display text-4xl">{content.title}</h1>
      {content.intro && <p className="mt-4 text-lg leading-relaxed text-plum-soft">{content.intro}</p>}

      {settings && (
        <div className="mt-8 space-y-3">
          {wa && (
            <a href={wa} target="_blank" rel="noopener noreferrer" className="btn w-full bg-[#25d366] py-4 text-base text-white">
              <WhatsAppIcon className="size-5" /> WhatsApp
            </a>
          )}
          {settings.email && (
            <a href={`mailto:${settings.email}`} className="btn-outline w-full py-4">
              <Mail className="size-5" /> {settings.email}
            </a>
          )}
          <div className="flex justify-center gap-5 pt-2 text-sm font-semibold text-plum-soft">
            {settings.instagram && <a href={settings.instagram} target="_blank" rel="noopener noreferrer" className="hover:text-rose">Instagram</a>}
            {settings.tiktok && <a href={settings.tiktok} target="_blank" rel="noopener noreferrer" className="hover:text-rose">TikTok</a>}
            {settings.snapchat && <a href={settings.snapchat} target="_blank" rel="noopener noreferrer" className="hover:text-rose">Snapchat</a>}
          </div>
        </div>
      )}

      <div className="mt-10 space-y-8">
        {content.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="mb-3 font-display text-2xl">{s.heading}</h2>
            {s.body.map((p, i) => (
              <p key={i} className="mb-3 leading-relaxed text-plum-soft">{p}</p>
            ))}
          </section>
        ))}
      </div>

    </article>
  );
}
