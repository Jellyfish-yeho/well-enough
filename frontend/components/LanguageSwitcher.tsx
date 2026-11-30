"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { type Locale, locales } from "@/i18n/locales";
import styles from "./SiteHeader.module.css";

const LABELS: Record<Locale, string> = { ko: "한국어", en: "English" };

/** 지금 보는 화면을 다른 언어로 연다. 고른 언어는 proxy가 쿠키에 기억한다. */
export function LanguageSwitcher() {
  const t = useTranslations("header");
  const current = useLocale();
  const pathname = usePathname();

  function hrefFor(locale: Locale) {
    const rest = pathname.split("/").slice(2).join("/");
    return `/${locale}${rest ? `/${rest}` : ""}`;
  }

  return (
    <nav aria-label={t("language")}>
      <ul role="list" className={styles.languages}>
        {locales.map((locale) => (
          <li key={locale}>
            <Link
              href={hrefFor(locale)}
              lang={locale}
              hrefLang={locale}
              className={styles.control}
              aria-current={locale === current ? "true" : undefined}
              prefetch={false}
            >
              {LABELS[locale]}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
