// Copie de backend/src/lib/sizeCalc.ts (même algorithme côté navigateur,
// pour afficher la taille conseillée sans appel réseau). Garder les deux identiques.
// Calcul de la taille conseillée à partir d'un tableau de tailles (SizeChart).
// Reprend exactement l'algorithme de l'Excel / de l'ancien sizeData.ts :
//   poids standard = hauteur − 100
//   taille de base = d'après la hauteur
//   écart = poids réel − poids standard → on monte ou on descend de N tailles
// puis on reste dans les tailles proposées par le produit.

export const ALL_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL", "6XL"] as const;
export type SizeName = (typeof ALL_SIZES)[number];

export interface HeightRange { maxHeight: number | null; size: SizeName }
export interface AdjRule { maxDeviation: number | null; steps: number } // null = au-delà
export interface WeightThresholds {
  below: SizeName;
  atOrAbove: SizeName;
  ranges: Array<{ maxHeight: number | null; threshold: number }>;
}

export type SizeChartRules =
  | { method: "HEIGHT_WEIGHT"; heightRanges: HeightRange[]; upwardRules: AdjRule[]; downwardRules: AdjRule[] }
  | { method: "WEIGHT_THRESHOLD"; weightThresholds: WeightThresholds };

const fits = (value: number, max: number | null) => max === null || value <= max;

function baseSize(height: number, ranges: HeightRange[]): SizeName {
  for (const r of ranges) if (fits(height, r.maxHeight)) return r.size;
  return ranges[ranges.length - 1].size;
}

function adjustment(deviation: number, rules: AdjRule[]): number {
  for (const r of rules) if (fits(deviation, r.maxDeviation)) return r.steps;
  return rules[rules.length - 1].steps;
}

/**
 * @param availableSizes tailles proposées par le produit (ses variantes)
 */
export function calculateSize(
  heightCm: number,
  weightKg: number,
  chart: SizeChartRules,
  availableSizes: readonly SizeName[],
): SizeName {
  if (chart.method === "WEIGHT_THRESHOLD") {
    const { ranges, below, atOrAbove } = chart.weightThresholds;
    const range = ranges.find((r) => fits(heightCm, r.maxHeight)) ?? ranges[ranges.length - 1];
    return weightKg < range.threshold ? below : atOrAbove;
  }

  const deviation = weightKg - (heightCm - 100);
  let steps = 0;
  if (deviation > 0) steps = adjustment(deviation, chart.upwardRules);
  else if (deviation < 0) steps = -adjustment(-deviation, chart.downwardRules);

  const idx = ALL_SIZES.indexOf(baseSize(heightCm, chart.heightRanges)) + steps;
  const available = availableSizes.map((s) => ALL_SIZES.indexOf(s));
  const clamped = Math.max(Math.min(...available), Math.min(Math.max(...available), idx));
  return ALL_SIZES[clamped];
}
