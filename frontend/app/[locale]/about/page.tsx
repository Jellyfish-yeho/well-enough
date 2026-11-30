import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { languageAlternates } from "@/i18n/alternates";
import { resolveLocale } from "@/i18n/locales";
import styles from "./page.module.css";

export async function generateMetadata({ params }: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: resolveLocale(locale), namespace: "meta" });
  return { title: t("aboutTitle"), alternates: { languages: languageAlternates("/about") } };
}

const SOURCES = {
  who: "https://www.ncbi.nlm.nih.gov/books/NBK566048/",
  ipaq: "https://sites.google.com/view/ipaq",
  cleaning: "https://biobank.ctsu.ox.ac.uk/ukb/ukb/docs/ipaq_analysis.pdf",
};

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  setRequestLocale(resolveLocale(locale));
  const t = await getTranslations("about");

  return (
    <article className={styles.about}>
      <h1>{t("title")}</h1>

      <section aria-labelledby="criteria">
        <h2 id="criteria">{t("criteriaHeading")}</h2>
        <p>{t("criteria")}</p>
        <p>
          <a href={SOURCES.who} rel="noopener noreferrer" target="_blank">
            {t("criteriaLink")}
          </a>
        </p>
      </section>

      <section aria-labelledby="verdict">
        <h2 id="verdict">{t("verdictHeading")}</h2>
        <ul>
          <li>{t("verdictUnder")}</li>
          <li>{t("verdictMet")}</li>
          <li>{t("verdictPlus")}</li>
        </ul>
      </section>

      <section aria-labelledby="formula">
        <h2 id="formula">{t("formulaHeading")}</h2>
        <p className={styles.formula}>{t("formula")}</p>
        <p>{t("formulaNote")}</p>
      </section>

      <section aria-labelledby="cleaning">
        <h2 id="cleaning">{t("cleaningHeading")}</h2>
        <ol>
          <li>{t("cleaning1")}</li>
          <li>{t("cleaning2")}</li>
          <li>{t("cleaning3")}</li>
        </ol>
        <p>
          <a href={SOURCES.cleaning} rel="noopener noreferrer" target="_blank">
            {t("cleaningSource")}
          </a>
        </p>
      </section>

      <section aria-labelledby="survey">
        <h2 id="survey">{t("surveyHeading")}</h2>
        <p>{t("survey")}</p>
        <p>
          <a href={SOURCES.ipaq} rel="noopener noreferrer" target="_blank">
            {t("surveyLink")}
          </a>
        </p>
      </section>

      <section aria-labelledby="privacy">
        <h2 id="privacy">{t("privacyHeading")}</h2>
        <ul>
          <li>{t("privacyAnswers")}</li>
          <li>{t("privacyAnonymousId")}</li>
          <li>{t("privacyIp")}</li>
        </ul>
      </section>

      <section aria-labelledby="services">
        <h2 id="services">{t("servicesHeading")}</h2>
        <ul>
          <li>{t("servicesTurnstile")}</li>
        </ul>
      </section>

      <p>
        <Link href={`/${locale}`}>{t("back")}</Link>
      </p>
    </article>
  );
}
