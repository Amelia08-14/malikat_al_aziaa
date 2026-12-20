// ⚠️ DONNÉES DE DÉMONSTRATION — pour tester la boutique en local / preview.
// Met des prix, du stock, des descriptions et des frais de livraison d'exemple,
// publie les 13 produits et crée le code promo BIENVENUE10.
// À ne pas lancer en production : la cliente saisit ses vrais prix dans l'admin.
//   npm run db:demo
import { prisma } from "../src/db.js";

const PRICES: Record<string, number> = {
  "781": 249, "782": 249, "795": 229, "704": 219, "706": 219, "672": 239,
  "787": 269, "789": 259, "752": 199, "754-1": 209, "811": 279, "670": 189, "1010": 149,
};

async function main() {
  const products = await prisma.product.findMany({ include: { variants: true } });
  for (const [i, p] of products.entries()) {
    await prisma.product.update({
      where: { id: p.id },
      data: {
        price: PRICES[p.code] ?? 199,
        compareAtPrice: i % 4 === 0 ? (PRICES[p.code] ?? 199) + 60 : null,
        status: "ACTIVE",
        isFeatured: ["781", "787", "811", "752"].includes(p.code),
        descriptionAr:
          p.descriptionAr ??
          "مشد بقماش ناعم ومرن ينحت الجسم ويمنحك قواماً مثالياً تحت ملابسك. خياطة غير مرئية، مريح طوال اليوم.",
        descriptionEn:
          p.descriptionEn ??
          "Soft, stretchy shapewear that sculpts your silhouette under any outfit. Invisible seams, comfortable all day.",
      },
    });
    for (const [j, v] of p.variants.entries()) {
      // quelques tailles en rupture pour tester les filtres
      await prisma.productVariant.update({ where: { id: v.id }, data: { stock: (i + j) % 5 === 0 ? 0 : 3 + ((i + j) % 6) } });
    }
  }

  const fees: Record<string, number> = { DXB: 15, SHJ: 20, AJM: 20, AUH: 25, UAQ: 25, RAK: 30, FUJ: 30 };
  for (const [code, fee] of Object.entries(fees)) {
    await prisma.shippingZone.update({
      where: { code },
      data: { fee, freeAbove: 400, etaDaysMin: code === "DXB" ? 1 : 2, etaDaysMax: code === "DXB" ? 2 : 4 },
    });
  }

  await prisma.promoCode.upsert({
    where: { code: "BIENVENUE10" },
    update: {},
    create: { code: "BIENVENUE10", type: "PERCENT", value: 10 },
  });

  console.log(`Démo : ${products.length} produits publiés avec prix et stock, frais de livraison, code BIENVENUE10.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
