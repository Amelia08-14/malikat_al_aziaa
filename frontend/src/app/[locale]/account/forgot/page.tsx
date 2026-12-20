import { setRequestLocale } from "next-intl/server";
import { ForgotForm } from "@/components/shop/AccountView";

export default async function ForgotPage({ params }: { params: Promise<{ locale: string }> }) {
  setRequestLocale((await params).locale);
  return <ForgotForm />;
}
