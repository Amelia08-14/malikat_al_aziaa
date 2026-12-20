import { defineRouting } from "next-intl/routing";

// Arabe par défaut (/ar), anglais (/en)
export const routing = defineRouting({
  locales: ["ar", "en"],
  defaultLocale: "ar",
  localePrefix: "always",
  // Toujours l'arabe à l'arrivée (pas de détection par la langue du navigateur)
  localeDetection: false,
});

export type Locale = (typeof routing.locales)[number];
