// Données de départ : tableaux de tailles, catégorie, 13 produits (en brouillon)
// et les 7 émirats. Peut être relancé sans risque : ce qui existe déjà n'est
// pas écrasé (les modifications faites dans l'admin sont conservées).
//   npm run db:seed
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { existsSync } from "node:fs";
import { prisma } from "../src/db.js";
import { hashPassword } from "../src/lib/auth.js";
import { saveProductImage } from "../src/lib/images.js";
import { croppedLegacyImage } from "./legacy-images.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "seed-data");
const load = (file: string) => JSON.parse(readFileSync(join(dataDir, file), "utf8"));

const charts = load("size-charts.json");
const products = load("products.json");

// Tarifs à confirmer avec la cliente : 0 AED en attendant (modifiable dans l'admin).
const EMIRATES = [
  { code: "DXB", nameAr: "دبي", nameEn: "Dubai" },
  { code: "AUH", nameAr: "أبوظبي", nameEn: "Abu Dhabi" },
  { code: "SHJ", nameAr: "الشارقة", nameEn: "Sharjah" },
  { code: "AJM", nameAr: "عجمان", nameEn: "Ajman" },
  { code: "UAQ", nameAr: "أم القيوين", nameEn: "Umm Al Quwain" },
  { code: "RAK", nameAr: "رأس الخيمة", nameEn: "Ras Al Khaimah" },
  { code: "FUJ", nameAr: "الفجيرة", nameEn: "Fujairah" },
];

async function main() {
  for (const c of charts) {
    await prisma.sizeChart.upsert({ where: { code: c.code }, update: {}, create: c });
  }

  const category = await prisma.category.upsert({
    where: { slug: "shapewear" },
    update: {},
    create: { slug: "shapewear", nameAr: "مشد", nameEn: "Shapewear" },
  });

  for (const p of products) {
    const chart = await prisma.sizeChart.findUniqueOrThrow({ where: { code: p.sizeChartCode } });
    await prisma.product.upsert({
      where: { code: p.code },
      update: {},
      create: {
        code: p.code,
        slug: `shapewear-${p.code}`,
        nameAr: p.nameAr,
        nameEn: `Shapewear ${p.code}`,
        noteAr: p.noteAr,
        price: 0, // prix à saisir dans l'admin
        status: "DRAFT",
        measurementDefs: p.measurementDefs,
        categoryId: category.id,
        sizeChartId: chart.id,
        variants: {
          create: p.variants.map((v: { size: string; sizeNumber: string; label: string | null; measurements: object | null; sortOrder: number }) => ({
            size: v.size,
            sizeNumber: v.sizeNumber,
            label: v.label,
            sku: `MAA-${p.code}-${v.size}`,
            stock: 0,
            measurements: v.measurements ?? undefined,
            sortOrder: v.sortOrder,
          })),
        },
      },
    });
  }

  for (const [i, e] of EMIRATES.entries()) {
    await prisma.shippingZone.upsert({
      where: { code: e.code },
      update: {},
      create: { ...e, fee: 0, sortOrder: i },
    });
  }

  // Paramètres par défaut (liens repris du site actuel)
  const DEFAULT_SETTINGS: Record<string, string> = {
    whatsapp: "971553054631",
    instagram: "https://www.instagram.com/malikat_alazya/",
    tiktok: "https://www.tiktok.com/@malikat_alazya",
    snapchat: "https://snapchat.com/t/zC4tDL01",
    email: "",
    announcementAr: "توصيل لجميع الإمارات • تغليف سري",
    announcementEn: "Delivery across the UAE • Discreet packaging",
    trn: "",
  };
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.setting.upsert({ where: { key }, update: {}, create: { key, value } });
  }

  // Photos actuelles (frontend/public/images_produit), recadrées sans logo → WebP, si le produit n'en a pas
  const imagesDir = resolve(process.env.SEED_IMAGES_DIR ?? "../frontend/public/images_produit");
  let imported = 0;
  for (const p of products) {
    const file = join(imagesDir, `${p.code}.png`);
    const product = await prisma.product.findUniqueOrThrow({ where: { code: p.code }, include: { _count: { select: { images: true } } } });
    if (product._count.images || !existsSync(file)) continue;
    const saved = await saveProductImage(await croppedLegacyImage(file, p.code), p.code.toLowerCase());
    await prisma.productImage.create({ data: { productId: product.id, path: saved.path, width: saved.width, height: saved.height } });
    imported++;
  }

  // Compte admin (ADMIN_EMAIL / ADMIN_PASSWORD dans .env), créé une seule fois
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  if (adminEmail && process.env.ADMIN_PASSWORD) {
    const exists = await prisma.adminUser.findUnique({ where: { email: adminEmail } });
    if (!exists) {
      await prisma.adminUser.create({
        data: { email: adminEmail, name: "Admin", passwordHash: await hashPassword(process.env.ADMIN_PASSWORD) },
      });
      console.log(`Compte admin créé : ${adminEmail}`);
    }
  } else {
    console.log("ADMIN_EMAIL / ADMIN_PASSWORD absents de .env : aucun compte admin créé.");
  }

  console.log(`${imported} photos importées.`);
  console.log(`Seed OK : ${charts.length} tableaux de tailles, ${products.length} produits, ${EMIRATES.length} émirats.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
