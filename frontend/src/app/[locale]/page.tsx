import { getTranslations, setRequestLocale } from "next-intl/server";
import { CreditCard, Package, Ruler, Truck } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { getProducts } from "@/lib/api";
import { ProductCard } from "@/components/shop/ProductCard";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const products = await getProducts();
  const featured = products.filter((p) => p.isFeatured);
  const grid = (featured.length >= 4 ? featured : products).slice(0, 8);
  const hero = (featured[0] ?? products[0])?.images[0];
  const heroSide = products.find((p) => p.images[0] && p.images[0].id !== hero?.id)?.images[0];

  const trust = [
    { icon: Truck, label: t("trustDelivery") },
    { icon: Package, label: t("trustDiscreet") },
    { icon: CreditCard, label: t("trustPay") },
  ];

  return (
    <>
      {/* Accroche : grand titre + photo en arche */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 start-1/2 size-[44rem] -translate-x-1/2 rounded-full bg-blush-light blur-3xl rtl:translate-x-1/2" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-10 md:grid-cols-2 md:pb-24 md:pt-16">
          <div className="text-center md:text-start">
            <p className="text-[11px] font-semibold uppercase tracking-[0.35em] text-rose">{t("heroEyebrow")}</p>
            <h1 className="mt-5 font-display text-5xl leading-[1.1] md:text-7xl">{t("heroTitle")}</h1>
            <p className="mx-auto mt-6 max-w-md text-lg leading-relaxed text-plum-soft md:mx-0">{t("heroText")}</p>
            <div className="mt-9 flex flex-col items-center gap-5 sm:flex-row sm:justify-center md:justify-start">
              <Link href="/shop" className="btn-primary px-10 py-4 text-base">{t("heroCta")}</Link>
              <Link href="/shop" className="flex items-center gap-2 text-sm font-semibold text-plum underline-offset-8 hover:underline">
                <Ruler className="size-4 text-rose" />
                {t("heroSecondary")}
              </Link>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-sm md:max-w-md">
            {hero && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={hero.lg} alt="" className="aspect-[3/4] w-full rounded-t-full rounded-b-[2rem] bg-sand object-cover shadow-[0_30px_60px_-20px_rgb(59_31_43/0.35)]" />
            )}
            {heroSide && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={heroSide.md} alt="" className="absolute -bottom-6 -start-6 hidden aspect-square w-36 rounded-full border-[6px] border-ivory bg-sand object-cover shadow-xl sm:block" />
            )}
          </div>
        </div>
      </section>

      {/* Réassurance, sur une ligne */}
      <section className="border-y border-line bg-white/60">
        <ul className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-10 gap-y-3 px-5 py-5 text-sm text-plum-soft">
          {trust.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-2">
              <Icon className="size-4 text-rose" />
              {label}
            </li>
          ))}
        </ul>
      </section>

      {/* La collection */}
      {grid.length > 0 && (
        <section className="mx-auto mt-20 max-w-6xl px-5">
          <div className="mx-auto mb-10 max-w-xl text-center">
            <h2 className="font-display text-4xl">{t("collection")}</h2>
            <p className="mt-3 text-plum-soft">{t("collectionText")}</p>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">
            {grid.map((p, i) => (
              <ProductCard key={p.id} product={p} priority={i < 4} />
            ))}
          </div>
          <div className="mt-12 text-center">
            <Link href="/shop" className="btn-outline px-10">{t("seeAll")}</Link>
          </div>
        </section>
      )}

      {/* Le calcul de taille, en 3 étapes */}
      <section className="mx-auto mt-24 max-w-6xl px-5">
        <div className="relative overflow-hidden rounded-[2.5rem] bg-plum px-6 py-14 text-center text-white md:px-16 md:py-20">
          <div className="pointer-events-none absolute -bottom-32 -end-32 size-96 rounded-full bg-rose/30 blur-3xl" />
          <Ruler className="mx-auto size-8 text-blush" strokeWidth={1.5} />
          <h2 className="mt-4 font-display text-3xl text-blush md:text-5xl">{t("fitTitle")}</h2>
          <p className="mx-auto mt-4 max-w-xl leading-relaxed text-white/75">{t("fitText")}</p>
          <ol className="relative mx-auto mt-12 grid max-w-3xl gap-6 md:grid-cols-3">
            {[t("fitStep1"), t("fitStep2"), t("fitStep3")].map((step, i) => (
              <li key={step} className="flex flex-col items-center gap-3">
                <span className="grid size-12 place-items-center rounded-full border border-blush/40 font-display text-xl text-blush">{i + 1}</span>
                <span className="font-semibold">{step}</span>
              </li>
            ))}
          </ol>
          <Link href="/shop" className="btn relative mt-12 bg-white px-10 py-4 text-base text-plum hover:bg-blush-light">{t("heroCta")}</Link>
        </div>
      </section>

      {/* Promesse de discrétion */}
      <section className="mx-auto mt-24 max-w-2xl px-5 text-center">
        <Package className="mx-auto size-8 text-rose" strokeWidth={1.5} />
        <h2 className="mt-4 font-display text-3xl">{t("promiseTitle")}</h2>
        <p className="mt-3 leading-relaxed text-plum-soft">{t("promiseText")}</p>
      </section>
    </>
  );
}
