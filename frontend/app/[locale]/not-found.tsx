import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import button from "@/components/ui/button.module.css";
import styles from "./status.module.css";

export default async function NotFound() {
  const t = await getTranslations("notFound");
  const locale = await getLocale();

  return (
    <div className={styles.status}>
      <h1>{t("title")}</h1>
      <p>{t("body")}</p>
      <Link href={`/${locale}`} className={`${button.button} ${button.secondary}`}>
        {t("home")}
      </Link>
    </div>
  );
}
