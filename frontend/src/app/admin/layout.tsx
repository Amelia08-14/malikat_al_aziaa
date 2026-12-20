import type { Metadata } from "next";
import { fontVars } from "@/lib/fonts";
import { AdminShell } from "@/components/admin/AdminShell";
import "../globals.css";
import { asset } from "@/lib/paths";

export const metadata: Metadata = {
  title: { default: "Admin — Malikat Al Azya", template: "%s — Malikat Admin" },
  robots: { index: false, follow: false },
  icons: { icon: asset("/favicon.png") },
};

// Back-office : une seule langue (anglais), de gauche à droite.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" dir="ltr">
      <body className={`${fontVars} antialiased`}>
        <AdminShell>{children}</AdminShell>
      </body>
    </html>
  );
}
