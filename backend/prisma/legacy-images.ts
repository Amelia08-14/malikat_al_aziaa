// Photos actuelles (affiches 3375×6000 de frontend/public/images_produit) :
// on garde seulement la zone du produit, sans le logo en haut ni le numéro en bas.
// Format 4:5, comme les cartes de la boutique.
// Le texte « رقم المنتج » passe derrière le produit : il ne peut pas être retiré
// par recadrage → à terme, remplacer par des photos sur fond uni depuis l'admin.
import sharp from "sharp";

const TOP = 1660; // juste sous le logo
const BOTTOM: Record<string, number> = { default: 4960, "1010": 4540, "811": 4660 }; // avant le numéro / le texte du bas

export async function croppedLegacyImage(file: string, code: string): Promise<Buffer> {
  const { width = 3375, height = 6000 } = await sharp(file).metadata();
  const scale = height / 6000;
  const top = Math.round(TOP * scale);
  const h = Math.round(((BOTTOM[code] ?? BOTTOM.default) - TOP) * scale);
  const w = Math.min(width, Math.round(h * 0.8));
  return sharp(file)
    .extract({ left: Math.round((width - w) / 2), top, width: w, height: h })
    .png()
    .toBuffer();
}
