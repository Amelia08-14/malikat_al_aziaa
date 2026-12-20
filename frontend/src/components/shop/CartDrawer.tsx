"use client";
import { useLocale, useTranslations } from "next-intl";
import { Minus, Plus, ShoppingBag, Trash2 } from "lucide-react";
import { Link, useRouter } from "@/i18n/navigation";
import { formatPrice, pick } from "@/lib/format";
import { Sheet } from "./Sheet";
import { useShop } from "./ShopProvider";

// Panier en tiroir latéral (panneau du bas sur mobile)
export function CartDrawer() {
  const t = useTranslations("cart");
  const locale = useLocale();
  const router = useRouter();
  const { cart, cartOpen, setCartOpen, cartSubtotal, setQuantity, removeFromCart } = useShop();
  const close = () => setCartOpen(false);

  return (
    <Sheet
      open={cartOpen}
      onClose={close}
      variant="side"
      title={t("title")}
      footer={
        cart.length > 0 && (
          <div className="space-y-3">
            <div className="flex items-center justify-between text-base font-bold">
              <span>{t("subtotal")}</span>
              <span>{formatPrice(cartSubtotal, locale)}</span>
            </div>
            <p className="text-xs text-plum-soft">{t("shippingNote")}</p>
            <button
              className="btn-primary w-full py-4 text-base"
              onClick={() => {
                close();
                router.push("/checkout");
              }}
            >
              {t("checkout")}
            </button>
          </div>
        )
      }
    >
      {cart.length === 0 ? (
        <div className="flex flex-col items-center gap-4 py-16 text-center">
          <div className="grid size-16 place-items-center rounded-full bg-blush-light text-rose">
            <ShoppingBag className="size-7" />
          </div>
          <p className="text-plum-soft">{t("empty")}</p>
          <Link href="/shop" onClick={close} className="btn-primary">
            {t("emptyCta")}
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {cart.map((item) => (
            <li key={item.variantId} className="flex gap-4 py-4">
              <Link href={`/products/${item.slug}`} onClick={close} className="shrink-0">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt="" className="size-24 rounded-2xl bg-white object-cover" />
                ) : (
                  <div className="size-24 rounded-2xl bg-sand" />
                )}
              </Link>
              <div className="flex flex-1 flex-col">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/products/${item.slug}`} onClick={close} className="font-semibold leading-snug">
                    {pick(item, "name", locale)}
                  </Link>
                  <button onClick={() => removeFromCart(item.variantId)} className="p-1 text-plum-soft hover:text-rose" aria-label={t("remove")}>
                    <Trash2 className="size-4" />
                  </button>
                </div>
                <span className="text-sm text-plum-soft">{t("size", { size: item.size })}</span>
                <div className="mt-auto flex items-center justify-between pt-2">
                  <div className="flex items-center rounded-full border border-line bg-white">
                    <button className="grid size-9 place-items-center" onClick={() => setQuantity(item.variantId, item.quantity - 1)} aria-label="-">
                      <Minus className="size-4" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold">{item.quantity}</span>
                    <button
                      className="grid size-9 place-items-center disabled:opacity-30"
                      disabled={item.quantity >= item.maxStock}
                      onClick={() => setQuantity(item.variantId, item.quantity + 1)}
                      aria-label="+"
                    >
                      <Plus className="size-4" />
                    </button>
                  </div>
                  <span className="font-bold">{formatPrice(item.price * item.quantity, locale)}</span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
