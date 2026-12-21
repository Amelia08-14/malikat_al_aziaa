// Remplace les photos importées par le seed par leur version détourée (fond
// transparent). Ne touche pas aux produits dont les photos ont été envoyées
// depuis l'admin (plusieurs photos ou nom de fichier différent).
//   npm run images:cutouts
import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { prisma } from "../src/db.js";
import { saveProductImage, deleteProductImage } from "../src/lib/images.js";

const imagesDir = resolve("prisma/seed-data/cutouts");

const products = await prisma.product.findMany({ include: { images: true } });
let done = 0;
for (const p of products) {
  const file = join(imagesDir, `${p.code}.webp`);
  const prefix = p.code.toLowerCase();
  const fromSeed = p.images.length === 1 && p.images[0].path.startsWith(`${prefix}-`);
  if (!existsSync(file) || (p.images.length && !fromSeed)) continue;
  const saved = await saveProductImage(file, prefix);
  await prisma.$transaction([
    prisma.productImage.deleteMany({ where: { productId: p.id } }),
    prisma.productImage.create({ data: { productId: p.id, path: saved.path, width: saved.width, height: saved.height } }),
  ]);
  for (const old of p.images) await deleteProductImage(old.path);
  done++;
}
console.log(`${done} photos détourées.`);
await prisma.$disconnect();
