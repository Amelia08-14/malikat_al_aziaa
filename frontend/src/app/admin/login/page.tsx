"use client";
import Image from "next/image";
import { Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/client";
import { btn, ErrorNote, Field, inputCls } from "@/components/admin/ui";
import { asset } from "@/lib/paths";

function Login() {
  const router = useRouter();
  const next = useSearchParams().get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/admin/login", { method: "POST", json: { email, password } });
      router.replace(next?.startsWith("/admin") ? next : "/admin");
    } catch {
      setError("Wrong email or password");
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-dvh place-items-center bg-ivory p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-2xl border border-line bg-white p-8 shadow-sm">
        <Image src={asset("/logo-web.png")} alt="Malikat Al Azya" width={480} height={302} className="mx-auto h-20 w-auto" priority />
        <h1 className="text-center text-lg font-bold">Back-office</h1>
        <Field label="Email"><input className={inputCls} type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><input className={inputCls} type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <ErrorNote error={error} />
        <button className={`${btn.primary} w-full py-2.5`} disabled={busy}>Sign in</button>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <Login />
    </Suspense>
  );
}
