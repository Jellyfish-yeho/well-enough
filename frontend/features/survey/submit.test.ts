import { describe, expect, test, vi } from "vitest";
import type { DiagnosisRequest } from "@/lib/diagnosis";
import { submitDiagnosis } from "./submit";

const REQUEST: DiagnosisRequest = {
  vigorous: { days: 0, minutesPerDay: null },
  moderate: { days: 0, minutesPerDay: null },
  walking: { days: 0, minutesPerDay: null },
  sittingMinutesPerDay: null,
  strengthDays: 0,
  dailyTotalConfirmed: false,
  turnstileToken: "token",
};

function respond(status: number, body: unknown, headers: Record<string, string> = {}) {
  return vi.fn<typeof fetch>().mockResolvedValue(
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } }),
  );
}

describe("submitDiagnosis", () => {
  test("저장되면 결과를 돌려준다", async () => {
    const fetchImpl = respond(201, { id: "abc" });

    const result = await submitDiagnosis(REQUEST, fetchImpl);

    expect(result).toEqual({ kind: "saved", diagnosis: { id: "abc" } });
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe("/api/diagnoses");
    expect(JSON.parse(init?.body as string)).toEqual(REQUEST);
  });

  test("하루 합계 확인이 필요하면 합계를 알려준다", async () => {
    const result = await submitDiagnosis(REQUEST, respond(422, { code: "DAILY_TOTAL_REVIEW", totalMinutesPerDay: 1000 }));

    expect(result).toEqual({ kind: "review", totalMinutesPerDay: 1000 });
  });

  test("횟수 제한이면 기다릴 시간을 알려준다", async () => {
    const result = await submitDiagnosis(REQUEST, respond(429, { code: "RATE_LIMITED" }, { "retry-after": "120" }));

    expect(result).toEqual({ kind: "rateLimited", retryAfterSeconds: 120 });
  });

  test("상황별로 안내를 나눈다", async () => {
    expect(await submitDiagnosis(REQUEST, respond(403, { code: "HUMAN_VERIFICATION_FAILED" }))).toEqual({
      kind: "verificationFailed",
    });
    expect(await submitDiagnosis(REQUEST, respond(400, { code: "VALIDATION_FAILED" }))).toEqual({ kind: "invalid" });
    expect(await submitDiagnosis(REQUEST, respond(503, { code: "HUMAN_VERIFICATION_UNAVAILABLE" }))).toEqual({
      kind: "unavailable",
    });
    expect(await submitDiagnosis(REQUEST, respond(502, "not json"))).toEqual({ kind: "unavailable" });
  });

  test("저장 응답 본문을 읽지 못하면 network", async () => {
    const result = await submitDiagnosis(REQUEST, respond(201, "{broken").mockResolvedValue(new Response("{broken", { status: 201 })));

    expect(result).toEqual({ kind: "network" });
  });

  test("연결이 끊기면 network", async () => {
    const result = await submitDiagnosis(REQUEST, vi.fn<typeof fetch>().mockRejectedValue(new TypeError("fail")));

    expect(result).toEqual({ kind: "network" });
  });
});
