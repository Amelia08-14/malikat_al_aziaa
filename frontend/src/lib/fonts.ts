import { Cairo } from "next/font/google";
import localFont from "next/font/local";

// Cairo : texte (arabe + latin). Somar : titres, identité de la marque.
export const cairo = Cairo({ variable: "--font-cairo", subsets: ["arabic", "latin"], display: "swap" });

export const somar = localFont({ src: "../../public/font/Somar.otf", variable: "--font-somar", display: "swap" });

export const fontVars = `${cairo.variable} ${somar.variable}`;
