import type { DiagnosisAnswers } from "@/lib/diagnosis";

/** 설문 8문항. 화면에 한 번에 하나씩 보여준다. */
export const STEPS = [
  "vigorousDays",
  "vigorousTime",
  "moderateDays",
  "moderateTime",
  "walkingDays",
  "walkingTime",
  "sittingTime",
  "strengthDays",
] as const;

export type StepId = (typeof STEPS)[number];

export type DaysStep = "vigorousDays" | "moderateDays" | "walkingDays" | "strengthDays";

export type TimeStep = "vigorousTime" | "moderateTime" | "walkingTime" | "sittingTime";

export type TimeAnswer = { kind: "minutes"; minutes: number } | { kind: "unknown" };

export type SurveyAnswers = Partial<Record<DaysStep, number> & Record<TimeStep, TimeAnswer>>;

/** 시간 문항과, 0일이면 그 시간 문항을 건너뛰게 하는 일수 문항. 앉아 있던 시간은 일수가 없다. */
const DAYS_FOR_TIME: Partial<Record<TimeStep, DaysStep>> = {
  vigorousTime: "vigorousDays",
  moderateTime: "moderateDays",
  walkingTime: "walkingDays",
};

/** 하루 합계 960분 확인 단계에서 "고칠게요"를 누르면 돌아갈 첫 시간 문항. */
export const ACTIVITY_TIME_STEPS: TimeStep[] = ["vigorousTime", "moderateTime", "walkingTime"];

export function isTimeStep(step: StepId): step is TimeStep {
  return step.endsWith("Time");
}

export function isDaysStep(step: StepId): step is DaysStep {
  return step.endsWith("Days");
}

/** 걷기를 포함한 신체활동 시간 문항인지. 앉아 있던 시간은 아니다. */
export function isActivityTimeStep(step: StepId): boolean {
  return step in DAYS_FOR_TIME;
}

/** 0일이라고 답해서 이 문항을 건너뛰는지. */
export function isSkipped(step: StepId, answers: SurveyAnswers): boolean {
  if (!isTimeStep(step)) {
    return false;
  }
  const daysStep = DAYS_FOR_TIME[step];
  return daysStep !== undefined && answers[daysStep] === 0;
}

export function isAnswered(step: StepId, answers: SurveyAnswers): boolean {
  return isSkipped(step, answers) || answers[step] !== undefined;
}

export function nextStep(step: StepId, answers: SurveyAnswers): StepId | null {
  for (let index = STEPS.indexOf(step) + 1; index < STEPS.length; index++) {
    if (!isSkipped(STEPS[index], answers)) {
      return STEPS[index];
    }
  }
  return null;
}

export function previousStep(step: StepId, answers: SurveyAnswers): StepId | null {
  for (let index = STEPS.indexOf(step) - 1; index >= 0; index--) {
    if (!isSkipped(STEPS[index], answers)) {
      return STEPS[index];
    }
  }
  return null;
}

/** 진행 표시용 번호(1부터). 건너뛴 문항도 번호를 차지한다. */
export function stepNumber(step: StepId): number {
  return STEPS.indexOf(step) + 1;
}

/** 아직 답하지 않은 첫 문항. 모두 답했으면 마지막 문항. 임시 저장에서 이어 할 때 쓴다. */
export function resumeStep(answers: SurveyAnswers): StepId {
  return STEPS.find((step) => !isAnswered(step, answers)) ?? STEPS[STEPS.length - 1];
}

/** 일수를 바꾸면, 0일일 때는 의미가 없어진 시간 답을 지운다. */
export function answerDays(answers: SurveyAnswers, step: DaysStep, days: number): SurveyAnswers {
  const next: SurveyAnswers = { ...answers, [step]: days };
  if (days === 0) {
    const timeStep = (Object.keys(DAYS_FOR_TIME) as TimeStep[]).find((key) => DAYS_FOR_TIME[key] === step);
    if (timeStep) {
      delete next[timeStep];
    }
  }
  return next;
}

export function isComplete(answers: SurveyAnswers): boolean {
  return STEPS.every((step) => isAnswered(step, answers));
}

/**
 * 백엔드에 보낼 형식으로 바꾼다. 시간이 null이면 묻지 않았거나(0일) 모르겠다는 뜻이다.
 * @throws Error 아직 답하지 않은 문항이 있을 때
 */
export function toDiagnosisAnswers(answers: SurveyAnswers): DiagnosisAnswers {
  if (!isComplete(answers)) {
    throw new Error("Survey is not complete");
  }
  const activity = (daysStep: DaysStep, timeStep: TimeStep) => {
    const days = answers[daysStep] as number;
    return { days, minutesPerDay: days === 0 ? null : minutesOf(answers[timeStep]) };
  };
  return {
    vigorous: activity("vigorousDays", "vigorousTime"),
    moderate: activity("moderateDays", "moderateTime"),
    walking: activity("walkingDays", "walkingTime"),
    sittingMinutesPerDay: minutesOf(answers.sittingTime),
    strengthDays: answers.strengthDays as number,
  };
}

function minutesOf(answer: TimeAnswer | undefined): number | null {
  return answer?.kind === "minutes" ? answer.minutes : null;
}
