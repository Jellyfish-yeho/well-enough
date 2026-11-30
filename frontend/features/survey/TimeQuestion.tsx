"use client";

import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import { LARGE_HOURS_FOR_ACTIVITY, formatDuration, parseDuration, splitMinutes } from "./duration";
import type { TimeAnswer } from "./steps";
import styles from "./survey.module.css";

const ACTIVITY_PRESETS = [10, 20, 30, 45, 60, 90];
const SITTING_PRESETS = [180, 300, 480, 600, 720];

interface Props {
  labelledBy: string;
  describedBy?: string;
  value: TimeAnswer | undefined;
  isActivity: boolean;
  showRequired: boolean;
  onChange: (answer: TimeAnswer | undefined) => void;
}

/**
 * 하루 시간을 묻는다. 자주 쓰는 값을 누르거나 시간·분을 직접 입력한다.
 * "잘 모르겠어요"는 한 번 대략적인 입력을 권하고, 그래도 모르면 "모르겠다"로 답한다.
 */
export function TimeQuestion({ labelledBy, describedBy, value, isActivity, showRequired, onChange }: Props) {
  const t = useTranslations("survey.time");
  const durationT = useTranslations("duration");
  const id = useId();
  const initial = value?.kind === "minutes" ? splitMinutes(value.minutes) : undefined;
  const [hours, setHours] = useState(initial ? String(initial.hours) : "");
  const [minutes, setMinutes] = useState(initial ? String(initial.minutes) : "");
  const [nudged, setNudged] = useState(false);

  const isUnknown = value?.kind === "unknown";
  const parsed = parseDuration(hours, minutes);
  const inputError = !isUnknown && !parsed.ok && parsed.error !== "required" ? parsed.error : undefined;
  const requiredError = showRequired && value === undefined && !inputError;
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const presets = isActivity ? ACTIVITY_PRESETS : SITTING_PRESETS;
  const largeHours = isActivity && !isUnknown && parsed.ok && parsed.minutes >= LARGE_HOURS_FOR_ACTIVITY * 60;

  function update(nextHours: string, nextMinutes: string) {
    setHours(nextHours);
    setMinutes(nextMinutes);
    const result = parseDuration(nextHours, nextMinutes);
    onChange(result.ok ? { kind: "minutes", minutes: result.minutes } : undefined);
  }

  function choosePreset(total: number) {
    const split = splitMinutes(total);
    update(String(split.hours), String(split.minutes));
  }

  function chooseUnknown() {
    setHours("");
    setMinutes("");
    setNudged(false);
    onChange({ kind: "unknown" });
  }

  const describedByIds = [describedBy, inputError || requiredError ? errorId : undefined, largeHours ? hintId : undefined]
    .filter(Boolean)
    .join(" ");

  if (isUnknown) {
    return (
      <div className={styles.unknownBox}>
        <p role="status">{t("unknownSelected")}</p>
        <button type="button" className={styles.linkButton} onClick={() => onChange(undefined)}>
          {t("enterInstead")}
        </button>
      </div>
    );
  }

  return (
    <div className={styles.timeQuestion}>
      <fieldset className={styles.fieldset} aria-labelledby={`${labelledBy} ${id}-presets`}>
        <p id={`${id}-presets`} className={styles.subLabel}>
          {t("presets")}
        </p>
        <div className={styles.presetGrid}>
          {presets.map((preset) => {
            const selected = value?.kind === "minutes" && value.minutes === preset;
            return (
              <button
                key={preset}
                type="button"
                className={styles.preset}
                aria-pressed={selected}
                onClick={() => choosePreset(preset)}
              >
                {formatDuration(preset, durationT)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset
        className={styles.fieldset}
        aria-labelledby={`${labelledBy} ${id}-custom`}
        aria-describedby={describedByIds || undefined}
      >
        <p id={`${id}-custom`} className={styles.subLabel}>
          {t("custom")} <span className={styles.muted}>({t("perDay")})</span>
        </p>
        <div className={styles.durationInputs}>
          <label className={styles.durationField}>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={2}
              value={hours}
              onChange={(event) => update(event.target.value, minutes)}
              aria-invalid={Boolean(inputError || requiredError) || undefined}
              className={styles.durationInput}
            />
            <span>{t("hours")}</span>
          </label>
          <label className={styles.durationField}>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={4}
              value={minutes}
              onChange={(event) => update(hours, event.target.value)}
              aria-invalid={Boolean(inputError || requiredError) || undefined}
              className={styles.durationInput}
            />
            <span>{t("minutes")}</span>
          </label>
        </div>
      </fieldset>

      {(inputError || requiredError) && (
        <p id={errorId} className={styles.error} role="alert">
          {inputError ? t(inputError) : t("required")}
        </p>
      )}
      {largeHours && (
        <p id={hintId} className={styles.hint} role="status">
          {t("largeHours", { duration: parsed.ok ? formatDuration(parsed.minutes, durationT) : "" })}
        </p>
      )}

      {nudged ? (
        <div className={styles.unknownBox}>
          <p role="status">{t("unknownNudge")}</p>
          <button type="button" className={styles.linkButton} onClick={chooseUnknown}>
            {t("stillUnknown")}
          </button>
        </div>
      ) : (
        <button type="button" className={styles.linkButton} onClick={() => setNudged(true)}>
          {t("unknown")}
        </button>
      )}
    </div>
  );
}
