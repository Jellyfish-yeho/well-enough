"use client";

import { useTranslations } from "next-intl";
import button from "@/components/ui/button.module.css";
import styles from "./status.module.css";

export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  const t = useTranslations("error");

  return (
    <div className={styles.status} role="alert">
      <h1>{t("title")}</h1>
      <p>{t("body")}</p>
      <button type="button" className={`${button.button} ${button.secondary}`} onClick={() => retry()}>
        {t("retry")}
      </button>
    </div>
  );
}
