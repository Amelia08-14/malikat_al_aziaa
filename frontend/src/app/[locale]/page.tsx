import { getLocale, getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getProducts } from "@/lib/api";
import { formatPrice, pick } from "@/lib/format";
import { asset } from "@/lib/paths";
import type { Product } from "@/lib/types";
import { HomeFit } from "@/components/shop/HomeFit";
import { ProductCard } from "@/components/shop/ProductCard";

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const products = await getProducts();

  // Trois modèles pour le calcul de taille, les suivants pour la collection
  const byFeatured = [...products].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
  const forFit = byFeatured.filter((p) => p.sizeChart && p.images.length).slice(0, 3);
  const others = byFeatured.filter((p) => !forFit.includes(p));
  const [lead, ...rest] = (others.length >= 5 ? others : byFeatured).slice(0, 5);

  const facts = [
    ["trustDelivery", "trustDeliveryText"],
    ["trustPay", "trustPayText"],
    ["trustHelp", "trustHelpText"],
  ] as const;

  return (
    <>
      <Hero />
      {forFit.length === 3 && <HomeFit products={forFit} />}

      {lead && (
        <section className="mx-auto max-w-6xl px-5 py-20 md:py-28">
          <div className="mb-10 flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-4xl md:text-5xl">{t("collection")}</h2>
              <p className="mt-4 leading-relaxed text-plum-soft">{t("collectionText")}</p>
            </div>
            <Link href="/shop" className="btn-outline px-8">{t("seeAll")}</Link>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-5">
            <LeadProduct product={lead} />
            {rest.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Discrétion : un carton sans rien dessus */}
      <section className="-mb-20 bg-plum text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-20 md:grid-cols-2 md:gap-16 md:py-28">
          <PlainBox />
          <div>
            <h2 className="font-display text-4xl text-blush md:text-6xl">{t("promiseTitle")}</h2>
            <p className="mt-5 max-w-md text-lg leading-relaxed text-white/85">{t("promiseText")}</p>
            <dl className="mt-10 divide-y divide-white/15 border-t border-white/15">
              {facts.map(([title, text]) => (
                <div key={title} className="flex flex-wrap justify-between gap-x-6 gap-y-1 py-4">
                  <dt className="font-semibold">{t(title)}</dt>
                  <dd className="text-white/75">{t(text)}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </>
  );
}

/** Premier écran : trois gaines détourées sur fond framboise, devant des courbes de silhouette. */
async function Hero() {
  const t = await getTranslations("home");
  return (
    <section className="relative isolate overflow-hidden bg-berry text-white">
      <div className="mx-auto grid max-w-6xl px-5 md:min-h-[min(42rem,calc(100svh-7.5rem))] md:grid-cols-2 md:items-center">
        <div className="relative z-10 pt-10 md:py-16">
          <h1 className="text-balance font-display text-[clamp(3.25rem,7.4vw,6.25rem)] leading-[1.12]">{t("heroTitle")}</h1>
          <p className="mt-5 max-w-md text-lg leading-relaxed text-white/90">{t("heroText")}</p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link href="/shop" className="btn bg-white px-9 py-4 text-base text-berry hover:bg-blush-light">{t("heroCta")}</Link>
            <a href="#fit" className="btn border border-white/50 px-7 py-4 text-base hover:bg-white/10">{t("heroSecondary")}</a>
          </div>
        </div>

        <div role="img" aria-label={t("productsAlt")} className="relative mt-6 h-[23rem] md:mt-0 md:h-full md:min-h-[36rem]">
          <Curves />
          {/* eslint-disable @next/next/no-img-element */}
          <img src={asset("/home/782.webp")} alt="" className="rise absolute bottom-10 left-[2%] h-[68%] w-auto md:bottom-20" style={{ animationDelay: "0.15s" }} />
          <img src={asset("/home/781.webp")} alt="" className="rise absolute bottom-10 right-[2%] h-[64%] w-auto md:bottom-20" style={{ animationDelay: "0.25s" }} />
          <img src={asset("/home/787.webp")} alt="" fetchPriority="high" className="rise absolute inset-x-0 bottom-4 mx-auto h-[90%] w-auto drop-shadow-[0_18px_30px_rgb(59_31_43/0.45)] md:bottom-10" />
          {/* eslint-enable @next/next/no-img-element */}
        </div>
      </div>
    </section>
  );
}

/** Lignes en sablier : la taille se creuse de plus en plus vers le centre. */
function Curves() {
  return (
    <svg viewBox="0 0 800 800" preserveAspectRatio="xMidYMid slice" aria-hidden className="absolute -inset-x-1/4 inset-y-0 -z-10 h-full w-[150%] text-blush [mask-image:linear-gradient(90deg,transparent,#000_22%,#000_78%,transparent)]">
      {Array.from({ length: 9 }, (_, i) => {
        const edge = 90 + i * 42;
        const waist = 40 + i * 24;
        return [1, -1].map((s) => (
          <path
            key={`${i}${s}`}
            d={`M ${400 + s * edge} -20 C ${400 + s * edge} 220, ${400 + s * waist} 240, ${400 + s * waist} 370 S ${400 + s * (edge + 50)} 560, ${400 + s * (edge + 50)} 820`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            opacity={0.6 - i * 0.055}
          />
        ));
      })}
    </svg>
  );
}

/** Grande carte de la collection (deux colonnes, deux rangées). */
async function LeadProduct({ product }: { product: Product }) {
  const locale = await getLocale();
  const img = product.images[0];
  return (
    <Link href={`/products/${product.slug}`} className="group relative col-span-2 flex min-h-[26rem] flex-col overflow-hidden rounded-[2rem] bg-blush md:row-span-2">
      {img && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={img.lg} alt="" loading="lazy" className="absolute inset-0 size-full object-cover transition duration-700 group-hover:scale-[1.03]" />
      )}
      <span className="relative mt-auto flex items-baseline justify-between gap-4 p-6 text-plum md:p-8">
        <span className="font-display text-2xl md:text-3xl">{pick(product, "name", locale)}</span>
        <span className="text-lg font-bold">{formatPrice(product.price, locale)}</span>
      </span>
    </Link>
  );
}

function PlainBox() {
  return (
    <svg viewBox="0 0 480 400" aria-hidden className="mx-auto w-full max-w-md">
      <ellipse cx="240" cy="352" rx="190" ry="26" fill="#000" opacity="0.22" />
      <path d="M240 58 430 128 240 206 50 128Z" fill="#e9cdb6" />
      <path d="M50 128 240 206V358L50 276Z" fill="#d3ae92" />
      <path d="M430 128 240 206V358L430 276Z" fill="#bd9478" />
      {/* ruban adhésif, du bord arrière au bord avant */}
      <path d="M129 98.900 161 87.100 351 160.400 319 173.600Z" fill="#f6e4d4" />
      <path d="M319 173.600 351 160.400V198L319 211.200Z" fill="#d9bba3" />
    </svg>
  );
}
