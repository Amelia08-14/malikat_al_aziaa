// Vérifie que le nouveau calcul (tableaux de tailles en JSON / base de données)
// donne exactement la même taille que l'ancien sizeData.ts, pour chaque produit,
// chaque hauteur de 130 à 215 cm et chaque poids de 30 à 180 kg.
//   npm run check:sizes
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PRODUCTS, calculateSize as legacyCalculate } from "./legacy/sizeData.js";
import { calculateSize, type SizeChartRules, type SizeName } from "../src/lib/sizeCalc.js";

const dataDir = join(dirname(fileURLToPath(import.meta.url)), "../prisma/seed-data");
const charts: Array<SizeChartRules & { code: string }> = JSON.parse(readFileSync(join(dataDir, "size-charts.json"), "utf8"));
const products: Array<{ code: string; sizeChartCode: string; variants: Array<{ size: SizeName }> }> =
  JSON.parse(readFileSync(join(dataDir, "products.json"), "utf8"));

let checked = 0;
const mismatches: string[] = [];

for (const legacy of PRODUCTS) {
  const p = products.find((x) => x.code === legacy.code)!;
  const chart = charts.find((c) => c.code === p.sizeChartCode)!;
  const sizes = p.variants.map((v) => v.size);
  for (let h = 130; h <= 215; h++) {
    for (let w = 30; w <= 180; w++) {
      checked++;
      const expected = legacyCalculate(h, w, legacy);
      const actual = calculateSize(h, w, chart, sizes);
      if (expected !== actual) mismatches.push(`${legacy.code} h=${h} w=${w}: attendu ${expected}, obtenu ${actual}`);
    }
  }
}

if (mismatches.length) {
  console.error(`✗ ${mismatches.length} différences sur ${checked} cas :`);
  console.error(mismatches.slice(0, 20).join("\n"));
  process.exit(1);
}
console.log(`✓ ${checked} cas vérifiés sur ${PRODUCTS.length} produits : résultats identiques à sizeData.ts`);
