"use client";

import { useTranslations } from "next-intl";
import styles from "./survey.module.css";

const DAY_OPTIONS = [0, 1, 2, 3, 4, 5, 6, 7];

interface Props {
  labelledBy: string;
  describedBy?: string;
  value: number | undefined;
  invalid: boolean;
  onChange: (days: number) => void;
}

/** 0–7일 중 하나를 고른다. 화살표 키로 움직일 수 있는 라디오 버튼이다. */
export function DaysQuestion({ labelledBy, describedBy, value, invalid, onChange }: Props) {
  const t = useTranslations("survey.days");

  return (
    <fieldset
      className={styles.fieldset}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
    >
      <div className={styles.dayGrid}>
        {DAY_OPTIONS.map((days) => (
          <label key={days} className={styles.choice}>
            <input
              type="radio"
              name="days"
              value={days}
              checked={value === days}
              onChange={() => onChange(days)}
              className={styles.choiceInput}
            />
            <span className={styles.choiceLabel}>{t("option", { count: days })}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
