import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { resolveLocale } from "@/i18n/locales";
import { Survey } from "@/features/survey/Survey";

export async function generateMetadata({ params }: PageProps<"/[locale]/diagnosis">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: resolveLocale(locale), namespace: "meta" });
  return { title: t("surveyTitle"), robots: { index: false } };
}

export default async function DiagnosisPage({ params }: PageProps<"/[locale]/diagnosis">) {
  const { locale } = await params;
  setRequestLocale(resolveLocale(locale));
  const nonce = (await headers()).get("x-nonce") ?? undefined;

  return (
    <Survey locale={locale} siteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ""} nonce={nonce} />
  );
}
