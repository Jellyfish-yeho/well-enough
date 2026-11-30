export const MAX_MINUTES_PER_DAY = 24 * 60;

/** 이보다 많은 "시간"을 입력하면 분을 잘못 넣은 것은 아닌지 확인 문구를 보여준다. */
export const LARGE_HOURS_FOR_ACTIVITY = 5;

export type DurationResult =
  | { ok: true; minutes: number }
  | { ok: false; error: "required" | "invalid" | "tooLong" };

/** "시간"과 "분" 칸의 입력을 하루 분으로 바꾼다. 빈 칸은 0으로 본다. */
export function parseDuration(hoursText: string, minutesText: string): DurationResult {
  const hours = hoursText.trim();
  const minutes = minutesText.trim();
  if (hours === "" && minutes === "") {
    return { ok: false, error: "required" };
  }
  if (!/^\d*$/.test(hours) || !/^\d*$/.test(minutes)) {
    return { ok: false, error: "invalid" };
  }
  const total = Number(hours || "0") * 60 + Number(minutes || "0");
  if (total > MAX_MINUTES_PER_DAY) {
    return { ok: false, error: "tooLong" };
  }
  return { ok: true, minutes: total };
}

export function splitMinutes(total: number): { hours: number; minutes: number } {
  return { hours: Math.floor(total / 60), minutes: total % 60 };
}

type DurationMessages = (
  key: "minutes" | "hours" | "hoursMinutes",
  values: { hours?: number; minutes?: number },
) => string;

/** 90 → "1시간 30분", 45 → "45분", 120 → "2시간" */
export function formatDuration(total: number, t: DurationMessages): string {
  const { hours, minutes } = splitMinutes(total);
  if (hours === 0) {
    return t("minutes", { minutes });
  }
  if (minutes === 0) {
    return t("hours", { hours });
  }
  return t("hoursMinutes", { hours, minutes });
}
