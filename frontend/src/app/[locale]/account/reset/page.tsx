import { Suspense } from "react";
import { setRequestLocale } from "next-intl/server";
import { ResetForm } from "@/components/shop/AccountView";

export default async function ResetPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return (
    <Suspense>
      <ResetForm />
    </Suspense>
  );
}
