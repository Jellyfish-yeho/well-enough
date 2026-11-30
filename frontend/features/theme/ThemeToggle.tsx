"use client";

import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import styles from "@/components/SiteHeader.module.css";
import { THEME_COOKIE, type Theme } from "./theme";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

/** 다크 모드 켜고 끄기. 고른 값은 쿠키에 1년 동안 기억한다. */
export function ThemeToggle() {
  const t = useTranslations("header");
  const theme = useSyncExternalStore(subscribe, currentTheme, () => null);
  const isDark = theme === "dark";

  function toggle() {
    const next: Theme = isDark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    document.cookie = `${THEME_COOKIE}=${next}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; SameSite=Lax`;
  }

  return (
    <button
      type="button"
      className={styles.control}
      aria-pressed={theme === null ? undefined : isDark}
      onClick={toggle}
    >
      <span aria-hidden="true">◐</span> {t("themeDark")}
    </button>
  );
}
