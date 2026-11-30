import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { resolveLocale } from "@/i18n/locales";
import { ResultView } from "@/features/result/ResultView";
import { fetchDiagnosis } from "@/lib/backend";

export async function generateMetadata({ params }: PageProps<"/[locale]/result/[id]">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: resolveLocale(locale), namespace: "meta" });
  // 결과는 진단한 사람만 볼 수 있다. 검색에 노출하지 않는다.
  return { title: t("resultTitle"), robots: { index: false, follow: false } };
}

export default async function ResultPage({ params }: PageProps<"/[locale]/result/[id]">) {
  const { locale, id } = await params;
  setRequestLocale(resolveLocale(locale));
  const anonymousId = (await cookies()).get("we_aid")?.value;
  const diagnosis = await fetchDiagnosis(id, anonymousId);
  if (!diagnosis) {
    notFound();
  }
  return <ResultView diagnosis={diagnosis} locale={locale} />;
}
