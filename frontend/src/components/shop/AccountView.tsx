"use client";
// Compte cliente : connexion / inscription, puis profil, mesures et commandes.
import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Link, useRouter } from "@/i18n/navigation";
import { api, ApiError } from "@/lib/client";
import type { PublicOrder } from "@/lib/types";
import { isValidFit } from "@/lib/recommend";
import { OrderSummary } from "./OrderSummary";
import { useShop, type Customer } from "./ShopProvider";

function useErrorText() {
  const t = useTranslations("account");
  return (err: unknown) =>
    err instanceof ApiError && err.code && ["BAD_CREDENTIALS", "EMAIL_TAKEN", "TOKEN"].includes(err.code)
      ? t(`errors.${err.code}` as "errors.BAD_CREDENTIALS")
      : t("errors.generic");
}

function AuthForms() {
  const t = useTranslations("account");
  const locale = useLocale();
  const router = useRouter();
  const next = useSearchParams().get("next");
  const { setCustomer, refreshCustomer, fit } = useShop();
  const errorText = useErrorText();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ email: "", password: "", firstName: "", lastName: "", phone: "" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const me =
        mode === "login"
          ? await api<Customer>("/account/login", { method: "POST", json: { email: form.email, password: form.password } })
          : await api<Customer>("/account/register", {
              method: "POST",
              json: {
                email: form.email,
                password: form.password,
                firstName: form.firstName,
                lastName: form.lastName || null,
                phone: form.phone || undefined,
                locale,
                fit: fit ?? undefined,
              },
            });
      setCustomer(me);
      await refreshCustomer();
      if (next?.startsWith("/")) router.push(next);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <div className="mb-6 grid grid-cols-2 rounded-full bg-sand p-1">
        {(["login", "register"] as const).map((m) => (
          <button key={m} onClick={() => setMode(m)} className={`rounded-full py-2.5 text-sm font-bold transition ${mode === m ? "bg-white text-rose shadow-sm" : "text-plum-soft"}`}>
            {t(m)}
          </button>
        ))}
      </div>
      <form onSubmit={submit} className="card space-y-4 p-6">
        {mode === "register" && (
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="label">{t("firstName")}</span><input className="field" required autoComplete="given-name" value={form.firstName} onChange={set("firstName")} /></label>
            <label className="block"><span className="label">{t("lastName")}</span><input className="field" autoComplete="family-name" value={form.lastName} onChange={set("lastName")} /></label>
          </div>
        )}
        <label className="block"><span className="label">{t("email")}</span><input className="field" dir="ltr" type="email" required autoComplete="email" value={form.email} onChange={set("email")} /></label>
        <label className="block">
          <span className="label">{t("password")}</span>
          <input className="field" dir="ltr" type="password" required minLength={mode === "register" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={set("password")} />
          {mode === "register" && <span className="mt-1 block text-xs text-plum-soft">{t("passwordHint")}</span>}
        </label>
        {mode === "register" && (
          <label className="block"><span className="label">{t("phone")}</span><input className="field" dir="ltr" type="tel" placeholder="050 123 4567" value={form.phone} onChange={set("phone")} /></label>
        )}
        {error && <p className="text-sm font-semibold text-rose">{error}</p>}
        <button className="btn-primary w-full" disabled={busy}>{mode === "login" ? t("submitLogin") : t("submitRegister")}</button>
        {mode === "login" && (
          <Link href="/account/forgot" className="block text-center text-sm font-semibold text-rose">{t("forgot")}</Link>
        )}
      </form>
    </div>
  );
}

function Dashboard({ customer }: { customer: Customer }) {
  const t = useTranslations("account");
  const tf = useTranslations("fit");
  const tcart = useTranslations("cart");
  const tcommon = useTranslations("common");
  const locale = useLocale();
  const { setCustomer, saveFit, fit, showToast } = useShop();
  const [orders, setOrders] = useState<PublicOrder[] | null>(null);
  const [profile, setProfile] = useState({ firstName: customer.firstName ?? "", lastName: customer.lastName ?? "", phone: customer.phone ?? "" });
  const [h, setH] = useState(String(fit?.heightCm ?? ""));
  const [w, setW] = useState(String(fit?.weightKg ?? ""));
  const errorText = useErrorText();

  useEffect(() => {
    api<PublicOrder[]>("/account/orders").then(setOrders).catch(() => setOrders([]));
  }, []);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      const me = await api<Customer>("/account/me", {
        method: "PUT",
        json: { firstName: profile.firstName, lastName: profile.lastName || null, phone: profile.phone || null, locale },
      });
      setCustomer(me);
      showToast(t("saved"));
    } catch (err) {
      showToast(errorText(err));
    }
  }

  function saveMeasurements(e: React.FormEvent) {
    e.preventDefault();
    const hn = Math.round(Number(h));
    const wn = Math.round(Number(w));
    if (!isValidFit(hn, wn)) return showToast(tf("invalid"));
    saveFit({ heightCm: hn, weightKg: wn });
    showToast(t("saved"));
  }

  async function logout() {
    await api("/account/logout", { method: "POST" }).catch(() => undefined);
    setCustomer(null);
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8 flex items-center justify-between gap-4">
        <h1 className="font-display text-3xl">{t("hello", { name: customer.firstName ?? "" })}</h1>
        <button className="btn-ghost" onClick={logout}>{t("logout")}</button>
      </div>
      <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_340px]">
        <section>
          <h2 className="mb-4 font-display text-xl">{t("orders")}</h2>
          {orders === null ? null : orders.length === 0 ? (
            <div className="card p-6 text-center text-plum-soft">
              {t("noOrders")}
              <div className="mt-4"><Link href="/shop" className="btn-primary">{tcart("emptyCta")}</Link></div>
            </div>
          ) : (
            <div className="space-y-4">{orders.map((o) => <OrderSummary key={o.number} order={o} />)}</div>
          )}
        </section>
        <div className="space-y-6">
          <form onSubmit={saveMeasurements} className="card space-y-3 p-5">
            <h2 className="font-display text-xl">{t("fitProfile")}</h2>
            <p className="text-xs text-plum-soft">{t("fitText")}</p>
            <div className="grid grid-cols-2 gap-3">
              <label><span className="label">{tf("height")}</span><input className="field" inputMode="numeric" value={h} onChange={(e) => setH(e.target.value)} /></label>
              <label><span className="label">{tf("weight")}</span><input className="field" inputMode="numeric" value={w} onChange={(e) => setW(e.target.value)} /></label>
            </div>
            <button className="btn-outline w-full">{tcommon("save")}</button>
          </form>
          <form onSubmit={saveProfile} className="card space-y-3 p-5">
            <h2 className="font-display text-xl">{t("profile")}</h2>
            <p className="text-sm text-plum-soft" dir="ltr">{customer.email}</p>
            <label className="block"><span className="label">{t("firstName")}</span><input className="field" required value={profile.firstName} onChange={(e) => setProfile((p) => ({ ...p, firstName: e.target.value }))} /></label>
            <label className="block"><span className="label">{t("lastName")}</span><input className="field" value={profile.lastName} onChange={(e) => setProfile((p) => ({ ...p, lastName: e.target.value }))} /></label>
            <label className="block"><span className="label">{t("phone")}</span><input className="field" dir="ltr" value={profile.phone} onChange={(e) => setProfile((p) => ({ ...p, phone: e.target.value }))} /></label>
            <button className="btn-outline w-full">{tcommon("save")}</button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function AccountView() {
  const { customer, customerLoaded } = useShop();
  if (!customerLoaded) return <div className="min-h-[50vh]" />;
  return customer ? <Dashboard customer={customer} /> : <AuthForms />;
}

export function ForgotForm() {
  const t = useTranslations("account");
  const locale = useLocale();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-center font-display text-3xl">{t("forgotTitle")}</h1>
      <p className="mt-2 text-center text-plum-soft">{t("forgotText")}</p>
      <form
        className="card mt-8 space-y-4 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          await api("/account/forgot", { method: "POST", json: { email, locale } }).catch(() => undefined);
          setSent(true);
        }}
      >
        {sent ? (
          <p className="text-center font-semibold text-plum">{t("forgotSent")}</p>
        ) : (
          <>
            <label className="block"><span className="label">{t("email")}</span><input className="field" dir="ltr" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <button className="btn-primary w-full">{t("forgotSend")}</button>
          </>
        )}
      </form>
    </div>
  );
}

export function ResetForm() {
  const t = useTranslations("account");
  const token = useSearchParams().get("token") ?? "";
  const router = useRouter();
  const { refreshCustomer } = useShop();
  const errorText = useErrorText();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-center font-display text-3xl">{t("resetTitle")}</h1>
      <form
        className="card mt-8 space-y-4 p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api("/account/reset", { method: "POST", json: { token, password } });
            await refreshCustomer();
            router.push("/account");
          } catch (err) {
            setError(errorText(err));
          }
        }}
      >
        <label className="block">
          <span className="label">{t("password")}</span>
          <input className="field" dir="ltr" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} />
          <span className="mt-1 block text-xs text-plum-soft">{t("passwordHint")}</span>
        </label>
        {error && <p className="text-sm font-semibold text-rose">{error}</p>}
        <button className="btn-primary w-full">{t("resetSubmit")}</button>
      </form>
    </div>
  );
}
