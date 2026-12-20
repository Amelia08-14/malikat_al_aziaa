// Appelé par l'API après une modification dans l'admin : rafraîchit les pages
// de la boutique qui utilisent ces données (catalogue, fiches, paramètres).
import { revalidateTag } from "next/cache";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || req.headers.get("x-revalidate-secret") !== secret) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { tags } = (await req.json().catch(() => ({}))) as { tags?: string[] };
  for (const tag of tags ?? ["products"]) revalidateTag(tag, { expire: 0 }); // immédiat : la prochaine visite voit la modif
  return NextResponse.json({ revalidated: tags ?? ["products"] });
}
