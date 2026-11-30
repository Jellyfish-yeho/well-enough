import { describe, expect, test } from "vitest";
import { formatDuration, parseDuration } from "./duration";

describe("parseDuration", () => {
  test("시간과 분을 하루 분으로 바꾼다", () => {
    expect(parseDuration("1", "30")).toEqual({ ok: true, minutes: 90 });
    expect(parseDuration("", "45")).toEqual({ ok: true, minutes: 45 });
    expect(parseDuration("2", "")).toEqual({ ok: true, minutes: 120 });
    expect(parseDuration(" 0 ", "0")).toEqual({ ok: true, minutes: 0 });
  });

  test("둘 다 비어 있으면 입력이 필요하다", () => {
    expect(parseDuration("", " ")).toEqual({ ok: false, error: "required" });
  });

  test("숫자가 아니거나 음수, 소수는 받지 않는다", () => {
    expect(parseDuration("-1", "")).toEqual({ ok: false, error: "invalid" });
    expect(parseDuration("1.5", "")).toEqual({ ok: false, error: "invalid" });
    expect(parseDuration("한", "")).toEqual({ ok: false, error: "invalid" });
  });

  test("하루 24시간을 넘을 수 없다", () => {
    expect(parseDuration("24", "0")).toEqual({ ok: true, minutes: 1440 });
    expect(parseDuration("24", "1")).toEqual({ ok: false, error: "tooLong" });
    expect(parseDuration("", "1441")).toEqual({ ok: false, error: "tooLong" });
  });
});

describe("formatDuration", () => {
  const t = (key: string, values: { hours?: number; minutes?: number }) =>
    `${key}:${values.hours ?? ""}:${values.minutes ?? ""}`;

  test("시간과 분 중 0인 쪽은 생략한다", () => {
    expect(formatDuration(45, t)).toBe("minutes::45");
    expect(formatDuration(120, t)).toBe("hours:2:");
    expect(formatDuration(90, t)).toBe("hoursMinutes:1:30");
    expect(formatDuration(0, t)).toBe("minutes::0");
  });
});
