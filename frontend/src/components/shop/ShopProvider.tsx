"use client";
// État partagé de la boutique : panier, taille/poids mémorisés, cliente connectée,
// tiroir du panier et petites notifications. Le panier et le profil de taille
// sont gardés dans le navigateur (localStorage) ; le profil est aussi enregistré
// dans le compte quand la cliente est connectée.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import type { PublicSettings } from "@/lib/types";

export interface CartItem {
  variantId: number;
  slug: string;
  code: string;
  nameAr: string;
  nameEn: string;
  size: string; // libellé affiché (S, « S / M »…)
  price: number;
  image: string | null;
  quantity: number;
  maxStock: number;
}

export interface FitProfile { heightCm: number; weightKg: number }

export interface Customer {
  id: number;
  email: string;
  phone: string | null;
  firstName: string | null;
  lastName: string | null;
  locale: string;
  fitProfile: FitProfile | null;
}

interface ShopState {
  settings: PublicSettings;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  addToCart: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  setQuantity: (variantId: number, quantity: number) => void;
  removeFromCart: (variantId: number) => void;
  clearCart: () => void;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  fit: FitProfile | null;
  saveFit: (fit: FitProfile) => void;
  customer: Customer | null;
  customerLoaded: boolean;
  refreshCustomer: () => Promise<void>;
  setCustomer: (c: Customer | null) => void;
  toast: string | null;
  showToast: (message: string) => void;
}

const Ctx = createContext<ShopState | null>(null);

export const useShop = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useShop must be used inside ShopProvider");
  return ctx;
};

const CART_KEY = "maa_cart";
const FIT_KEY = "maa_fit";

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function ShopProvider({ settings, children }: { settings: PublicSettings; children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [fit, setFit] = useState<FitProfile | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [customerLoaded, setCustomerLoaded] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Lecture du navigateur au premier affichage
  useEffect(() => {
    setCart(readStorage<CartItem[]>(CART_KEY, []));
    setFit(readStorage<FitProfile | null>(FIT_KEY, null));
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (hydrated) localStorage.setItem(CART_KEY, JSON.stringify(cart));
  }, [cart, hydrated]);

  const refreshCustomer = useCallback(async () => {
    try {
      const me = await api<Customer>("/account/me");
      setCustomer(me);
      // Le profil du compte prime ; sinon on envoie celui du navigateur au compte
      if (me.fitProfile) {
        setFit(me.fitProfile);
        localStorage.setItem(FIT_KEY, JSON.stringify(me.fitProfile));
      } else {
        const local = readStorage<FitProfile | null>(FIT_KEY, null);
        if (local) api("/account/fit", { method: "PUT", json: local }).catch(() => undefined);
      }
    } catch {
      setCustomer(null);
    } finally {
      setCustomerLoaded(true);
    }
  }, []);

  useEffect(() => {
    refreshCustomer();
  }, [refreshCustomer]);

  const saveFit = useCallback(
    (next: FitProfile) => {
      setFit(next);
      localStorage.setItem(FIT_KEY, JSON.stringify(next));
      if (customer) api("/account/fit", { method: "PUT", json: next }).catch(() => undefined);
    },
    [customer],
  );

  const addToCart = useCallback((item: Omit<CartItem, "quantity">, quantity = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.variantId === item.variantId);
      if (existing) {
        return prev.map((i) =>
          i.variantId === item.variantId ? { ...i, ...item, quantity: Math.min(item.maxStock, i.quantity + quantity) } : i,
        );
      }
      return [...prev, { ...item, quantity: Math.min(item.maxStock, quantity) }];
    });
  }, []);

  const setQuantity = useCallback((variantId: number, quantity: number) => {
    setCart((prev) =>
      quantity <= 0
        ? prev.filter((i) => i.variantId !== variantId)
        : prev.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(quantity, Math.max(i.maxStock, 1)) } : i)),
    );
  }, []);

  const removeFromCart = useCallback((variantId: number) => setCart((prev) => prev.filter((i) => i.variantId !== variantId)), []);
  const clearCart = useCallback(() => setCart([]), []);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast((t) => (t === message ? null : t)), 2500);
  }, []);

  const value = useMemo<ShopState>(
    () => ({
      settings,
      cart,
      cartCount: cart.reduce((s, i) => s + i.quantity, 0),
      cartSubtotal: cart.reduce((s, i) => s + i.quantity * i.price, 0),
      addToCart,
      setQuantity,
      removeFromCart,
      clearCart,
      cartOpen,
      setCartOpen,
      fit,
      saveFit,
      customer,
      customerLoaded,
      refreshCustomer,
      setCustomer,
      toast,
      showToast,
    }),
    [settings, cart, addToCart, setQuantity, removeFromCart, clearCart, cartOpen, fit, saveFit, customer, customerLoaded, refreshCustomer, toast, showToast],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          className="fixed inset-x-4 bottom-24 z-[70] mx-auto max-w-sm rounded-2xl bg-plum px-5 py-3 text-center text-sm font-semibold text-white shadow-lg md:bottom-8"
        >
          {toast}
        </div>
      )}
    </Ctx.Provider>
  );
}
