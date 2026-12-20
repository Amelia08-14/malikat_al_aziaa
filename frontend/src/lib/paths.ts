// Sous-dossier du site (ex. "/test" pour la version de recette, "" en production).
// Next.js préfixe tout seul les liens et les pages ; ce préfixe sert pour le reste :
// appels à l'API, photos /uploads et fichiers de /public utilisés dans <img> / next/image.
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

/** Préfixe un chemin absolu ("/logo.png", "/uploads/…") avec le sous-dossier. */
export const asset = (path: string | null | undefined) => (path ? `${BASE_PATH}${path}` : "");
