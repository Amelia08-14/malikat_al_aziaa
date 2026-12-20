import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { AccountView } from "@/components/shop/AccountView";

export default async function AccountPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return (
    <Suspense>
      <AccountView />
    </Suspense>
  );
}
