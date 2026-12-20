// Exporte la logique de tailles du site actuel (frontend/src/data/sizeData.ts)
// vers des fichiers JSON utilisés par le seed de la base.
// À relancer seulement si sizeData.ts change :  npx tsx scripts/export-size-data.ts
import { writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  PRODUCTS,
  getSizeNumber,
  getSizeDisplayLabel,
} from "./legacy/sizeData.js";

const outDir = join(dirname(fileURLToPath(import.meta.url)), "../prisma/seed-data");
mkdirSync(outDir, { recursive: true });

// Infinity n'existe pas en JSON : on le remplace par null (« au-delà »).
const finite = (n: number) => (Number.isFinite(n) ? n : null);

type Group = (typeof PRODUCTS)[number]["sizeGroup"];
const groupCodes = new Map<Group, string>();
const charts: unknown[] = [];

for (const p of PRODUCTS) {
  if (p.customCalculate) continue; // 1010 : traité à part ci-dessous
  if (groupCodes.has(p.sizeGroup)) continue;
  // Le groupe partagé par 781/782/795/704/706/672 s'appelle MAIN dans l'Excel.
  const code = p.code === "781" ? "MAIN" : p.code;
  groupCodes.set(p.sizeGroup, code);
  charts.push({
    code,
    name: code === "MAIN" ? "Groupe principal (781 782 795 704 706 672)" : `Groupe ${code}`,
    method: "HEIGHT_WEIGHT",
    heightRanges: p.sizeGroup.heightRanges,
    upwardRules: p.sizeGroup.upwardAdjustments.map((r) => ({ maxDeviation: finite(r.maxDeviation), steps: r.steps })),
    downwardRules: p.sizeGroup.downwardAdjustments.map((r) => ({ maxDeviation: finite(r.maxDeviation), steps: r.steps })),
  });
}

// 1010 : seuil de poids selon la hauteur (copie exacte de customCalculate).
charts.push({
  code: "1010",
  name: "Groupe 1010 (seuil de poids)",
  method: "WEIGHT_THRESHOLD",
  weightThresholds: {
    below: "S",
    atOrAbove: "XL",
    ranges: [
      { maxHeight: 150, threshold: 59 },
      { maxHeight: 157, threshold: 69 },
      { maxHeight: 170, threshold: 79 },
      { maxHeight: null, threshold: 80 },
    ],
  },
});

const products = PRODUCTS.map((p) => ({
  code: p.code,
  nameAr: p.nameAr,
  category: p.category,
  sizeChartCode: p.customCalculate ? "1010" : groupCodes.get(p.sizeGroup),
  noteAr: p.note ?? null,
  measurementDefs: p.measurementDefs,
  variants: p.availableSizes.map((size, i) => {
    const label = getSizeDisplayLabel(size, p);
    return {
      size,
      sizeNumber: getSizeNumber(size, p),
      label: label === size ? null : label,
      measurements: p.measurements[size] ?? null,
      sortOrder: i,
    };
  }),
}));

writeFileSync(join(outDir, "size-charts.json"), JSON.stringify(charts, null, 2) + "\n");
writeFileSync(join(outDir, "products.json"), JSON.stringify(products, null, 2) + "\n");
console.log(`${charts.length} tableaux de tailles, ${products.length} produits exportés.`);
