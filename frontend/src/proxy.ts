import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

// Ajoute /ar ou /en aux adresses de la boutique. Le back-office (/admin),
// la page de liens (/links), l'API et les fichiers ne sont pas concernés.
export default createMiddleware(routing);

export const config = {
  matcher: ["/((?!api|admin|links|uploads|_next|_vercel|.*\\..*).*)"],
};
