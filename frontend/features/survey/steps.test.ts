import { describe, expect, test } from "vitest";
import {
  type SurveyAnswers,
  answerDays,
  isComplete,
  nextStep,
  previousStep,
  resumeStep,
  stepNumber,
  toDiagnosisAnswers,
} from "./steps";

const minutes = (value: number) => ({ kind: "minutes", minutes: value }) as const;

const complete: SurveyAnswers = {
  vigorousDays: 2,
  vigorousTime: minutes(30),
  moderateDays: 1,
  moderateTime: { kind: "unknown" },
  walkingDays: 5,
  walkingTime: minutes(20),
  sittingTime: minutes(480),
  strengthDays: 1,
};

describe("문항 이동", () => {
  test("0일이면 그 활동의 시간 문항을 건너뛴다", () => {
    const answers = { vigorousDays: 0, moderateDays: 0, walkingDays: 0 };

    expect(nextStep("vigorousDays", answers)).toBe("moderateDays");
    expect(nextStep("moderateDays", answers)).toBe("walkingDays");
    expect(nextStep("walkingDays", answers)).toBe("sittingTime");
  });

  test("1일 이상이면 시간 문항으로 간다", () => {
    expect(nextStep("vigorousDays", { vigorousDays: 3 })).toBe("vigorousTime");
  });

  test("이전으로 갈 때도 건너뛴 문항은 지나친다", () => {
    expect(previousStep("moderateDays", { vigorousDays: 0 })).toBe("vigorousDays");
    expect(previousStep("moderateDays", { vigorousDays: 2 })).toBe("vigorousTime");
    expect(previousStep("vigorousDays", {})).toBeNull();
  });

  test("마지막 문항 다음은 없다", () => {
    expect(nextStep("strengthDays", complete)).toBeNull();
  });

  test("진행 번호는 건너뛴 문항도 센다", () => {
    expect(stepNumber("vigorousDays")).toBe(1);
    expect(stepNumber("moderateDays")).toBe(3);
    expect(stepNumber("strengthDays")).toBe(8);
  });

  test("임시 저장에서 이어 하면 답하지 않은 첫 문항부터 연다", () => {
    expect(resumeStep({})).toBe("vigorousDays");
    expect(resumeStep({ vigorousDays: 0, moderateDays: 2 })).toBe("moderateTime");
    expect(resumeStep(complete)).toBe("strengthDays");
  });
});

describe("답 바꾸기", () => {
  test("일수를 0으로 바꾸면 그 활동의 시간 답을 지운다", () => {
    const answers = answerDays(complete, "vigorousDays", 0);

    expect(answers.vigorousTime).toBeUndefined();
    expect(answers.moderateTime).toEqual({ kind: "unknown" });
  });

  test("근력운동 일수는 시간 문항이 없다", () => {
    expect(answerDays(complete, "strengthDays", 0)).toEqual({ ...complete, strengthDays: 0 });
  });
});

describe("toDiagnosisAnswers", () => {
  test("모르겠다와 0일은 시간 null로 보낸다", () => {
    expect(toDiagnosisAnswers({ ...complete, walkingDays: 0, walkingTime: undefined })).toEqual({
      vigorous: { days: 2, minutesPerDay: 30 },
      moderate: { days: 1, minutesPerDay: null },
      walking: { days: 0, minutesPerDay: null },
      sittingMinutesPerDay: 480,
      strengthDays: 1,
    });
  });

  test("답하지 않은 문항이 있으면 보내지 않는다", () => {
    const partial: SurveyAnswers = { ...complete };
    delete partial.strengthDays;

    expect(isComplete(partial)).toBe(false);
    expect(() => toDiagnosisAnswers(partial)).toThrow();
  });
});
