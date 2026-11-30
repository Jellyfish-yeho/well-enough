import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { languageAlternates } from "@/i18n/alternates";
import { resolveLocale } from "@/i18n/locales";
import button from "@/components/ui/button.module.css";
import styles from "./page.module.css";

export const metadata: Metadata = {
  alternates: { languages: languageAlternates("") },
};

export default async function LandingPage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(resolveLocale(locale));
  const t = await getTranslations("landing");
  const common = await getTranslations("common");

  return (
    <div className={styles.landing}>
      <h1 className={styles.title}>{t("title")}</h1>
      <p className={styles.lead}>{t("lead")}</p>

      <ul role="list" className={styles.facts} aria-label={t("factsLabel")}>
        <li>{t("factDuration")}</li>
        <li>{t("factQuestions")}</li>
        <li>{t("factNoLogin")}</li>
      </ul>

      <Link
        href={`/${locale}/diagnosis`}
        className={`${button.button} ${button.primary} ${button.block}`}
      >
        {t("start")}
      </Link>

      <p className={styles.about}>
        <Link href={`/${locale}/about`}>{t("about")}</Link>
      </p>

      <p className={styles.note}>
        {common("notMedicalAdvice")} {common("audience")}
      </p>
    </div>
  );
}
