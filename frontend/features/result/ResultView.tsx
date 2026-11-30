import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import button from "@/components/ui/button.module.css";
import { formatDuration } from "@/features/survey/duration";
import type { ActivityAnswer, AerobicVerdict, Diagnosis } from "@/lib/diagnosis";
import { Gauge } from "./Gauge";
import styles from "./result.module.css";

/** WHO가 추가 건강 이점이 있다고 보는 기준(주당 분). */
const PLUS_MINUTES = 300;

const ICONS: Record<AerobicVerdict, string> = {
  UNDER: "!",
  MET: "✓",
  PLUS: "★",
  NOT_JUDGEABLE: "?",
};

const VERDICT_CLASS: Record<AerobicVerdict, string> = {
  UNDER: styles.under,
  MET: styles.met,
  PLUS: styles.plus,
  NOT_JUDGEABLE: styles.notJudgeable,
};

interface Props {
  diagnosis: Diagnosis;
  locale: string;
}

/** 결과는 서버가 계산한 값을 그대로 보여준다. 판정은 색만이 아니라 아이콘과 문구로도 알린다. */
export async function ResultView({ diagnosis, locale }: Props) {
  const t = await getTranslations("result");
  const durationT = await getTranslations("duration");
  const format = await getFormatter();
  const { aerobic, strength, answers } = diagnosis;
  const verdict = aerobic.verdict;

  const activityValue = (activity: ActivityAnswer) => {
    if (activity.days === 0) {
      return t("none");
    }
    if (activity.minutesPerDay === null) {
      return t("walkingUnknownTime", { days: activity.days });
    }
    return t("walkingValue", { days: activity.days, duration: formatDuration(activity.minutesPerDay, durationT) });
  };

  return (
    <article className={styles.result}>
      <header className={styles.header}>
        <h1 className={styles.title}>{t("title")}</h1>
        <p className={styles.muted}>
          {t("diagnosedAt", { date: format.dateTime(new Date(diagnosis.createdAt), { dateStyle: "long" }) })}
        </p>
      </header>

      <section className={`${styles.card} ${VERDICT_CLASS[verdict]}`} aria-labelledby="aerobic-heading">
        <h2 id="aerobic-heading" className={styles.cardHeading}>
          {t("aerobicHeading")}
        </h2>
        <div className={styles.verdict}>
          <span className={styles.icon} aria-hidden="true">
            {ICONS[verdict]}
          </span>
          <div>
            <p className={styles.headline}>{t(`headline.${verdict}`, { minutes: aerobic.shortfallMinutes ?? 0 })}</p>
            <p className={styles.badge}>{t(`verdict.${verdict}`)}</p>
          </div>
        </div>

        {aerobic.convertedMinutes !== null ? (
          <>
            <p className={styles.converted}>
              {t("converted", { converted: aerobic.convertedMinutes, target: aerobic.targetMinutes })}
            </p>
            <Gauge
              convertedMinutes={aerobic.convertedMinutes}
              targetMinutes={aerobic.targetMinutes}
              plusMinutes={PLUS_MINUTES}
              label={t("gaugeLabel", {
                converted: aerobic.convertedMinutes,
                target: aerobic.targetMinutes,
                plus: PLUS_MINUTES,
              })}
              targetLabel={t("gaugeTarget", { minutes: aerobic.targetMinutes })}
              plusLabel={t("gaugePlus", { minutes: PLUS_MINUTES })}
            />
            {aerobic.moderateMinutes !== null && aerobic.vigorousMinutes !== null && (
              <p className={styles.muted}>
                {t("formula", { moderate: aerobic.moderateMinutes, vigorous: aerobic.vigorousMinutes })}
                <br />
                {t("formulaNote")}
              </p>
            )}
          </>
        ) : (
          aerobic.notJudgeableReason && <p>{t(`notJudgeable.${aerobic.notJudgeableReason}`)}</p>
        )}
      </section>

      <section className={`${styles.card} ${strength.met ? styles.met : styles.under}`} aria-labelledby="strength-heading">
        <h2 id="strength-heading" className={styles.cardHeading}>
          {t("strengthHeading")}
        </h2>
        <div className={styles.verdict}>
          <span className={styles.icon} aria-hidden="true">
            {strength.met ? "✓" : "!"}
          </span>
          <div>
            <p className={styles.headline}>{t("strength", { days: strength.days, target: strength.targetDays })}</p>
            <p className={styles.badge}>{strength.met ? t("strengthMet") : t("strengthUnder")}</p>
          </div>
        </div>
      </section>

      <section className={styles.reference} aria-labelledby="reference-heading">
        <h2 id="reference-heading" className={styles.cardHeading}>
          {t("referenceHeading")}
        </h2>
        <dl className={styles.referenceList}>
          <div>
            <dt>{t("walking")}</dt>
            <dd>{activityValue(answers.walking)}</dd>
          </div>
          <div>
            <dt>{t("sitting")}</dt>
            <dd>
              {answers.sittingMinutesPerDay === null
                ? t("unknown")
                : t("sittingValue", { duration: formatDuration(answers.sittingMinutesPerDay, durationT) })}
            </dd>
          </div>
        </dl>
      </section>

      <div className={styles.actions}>
        <Link href={`/${locale}/diagnosis`} className={`${button.button} ${button.primary} ${button.block}`}>
          {t("again")}
        </Link>
        <Link href={`/${locale}/about`} className={`${button.button} ${button.secondary} ${button.block}`}>
          {t("about")}
        </Link>
      </div>

      <p className={styles.disclaimer}>{t("disclaimer")}</p>
    </article>
  );
}
