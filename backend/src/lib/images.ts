// Photos produits : conversion en WebP en 3 tailles avec sharp.
// Fichiers : <UPLOADS_DIR>/products/<base>-{400,800,1600}.webp
import sharp from "sharp";
import { mkdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { randomBytes } from "node:crypto";
import { env } from "../env.js";

const WIDTHS = [400, 800, 1600] as const;
const dir = () => join(env.UPLOADS_DIR, "products");

export async function saveProductImage(input: Buffer | string, prefix: string) {
  await mkdir(dir(), { recursive: true });
  const base = `${prefix}-${randomBytes(4).toString("hex")}`;
  const meta = await sharp(input).rotate().metadata();
  for (const w of WIDTHS) {
    await sharp(input)
      .rotate() // respecte l'orientation des photos prises au téléphone
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(join(dir(), `${base}-${w}.webp`));
  }
  return { path: base, width: meta.width ?? null, height: meta.height ?? null };
}

export async function deleteProductImage(base: string) {
  await Promise.all(WIDTHS.map((w) => unlink(join(dir(), `${base}-${w}.webp`)).catch(() => undefined)));
}
