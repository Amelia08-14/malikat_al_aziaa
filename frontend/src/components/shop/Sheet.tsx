"use client";
// Panneau générique : monte du bas sur mobile, tiroir latéral ou fenêtre
// centrée sur ordinateur. Fermeture par le fond, la croix ou Échap.
import { useEffect } from "react";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";

interface Props {
  open: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  variant?: "side" | "center";
}

export function Sheet({ open, onClose, title, children, footer, variant = "center" }: Props) {
  const t = useTranslations("common");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  if (!open) return null;

  const panel =
    variant === "side"
      ? "inset-x-0 bottom-0 max-h-[90dvh] rounded-t-3xl md:inset-y-0 md:bottom-auto md:end-0 md:start-auto md:h-dvh md:max-h-none md:w-[420px] md:rounded-none"
      : "inset-x-0 bottom-0 max-h-[92dvh] rounded-t-3xl md:inset-auto md:start-1/2 md:top-1/2 md:w-[480px] md:max-h-[85dvh] md:-translate-y-1/2 md:rounded-3xl ltr:md:-translate-x-1/2 rtl:md:translate-x-1/2";

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true">
      <button aria-label={t("close")} className="absolute inset-0 bg-plum/40 backdrop-blur-[2px]" onClick={onClose} />
      <div className={`absolute flex flex-col bg-ivory shadow-2xl ${panel}`}>
        <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-line md:hidden" />
        <div className="flex items-center justify-between gap-4 px-5 pb-2 pt-3 md:pt-5">
          <div className="font-display text-xl text-plum">{title}</div>
          <button onClick={onClose} aria-label={t("close")} className="grid size-10 place-items-center rounded-full hover:bg-sand">
            <X className="size-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 pb-5">{children}</div>
        {footer && <div className="border-t border-line bg-white px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  );
}
