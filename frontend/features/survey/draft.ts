import { STEPS, type StepId, type SurveyAnswers, resumeStep } from "./steps";

/**
 * 진행 중인 설문 임시 저장. 탭을 닫으면 지워지도록 sessionStorage에 둔다.
 * 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 조용히 저장하지 않는다.
 */
const KEY = "well-enough.survey.v1";

export interface Draft {
  step: StepId;
  answers: SurveyAnswers;
}

export function loadDraft(storage: Storage | undefined = safeSessionStorage()): Draft {
  const empty: Draft = { step: STEPS[0], answers: {} };
  try {
    const raw = storage?.getItem(KEY);
    if (!raw) {
      return empty;
    }
    const parsed = JSON.parse(raw) as Partial<Draft>;
    const answers = sanitize(parsed.answers);
    return { step: resumeStep(answers), answers };
  } catch {
    return empty;
  }
}

export function saveDraft(draft: Draft, storage: Storage | undefined = safeSessionStorage()): void {
  try {
    storage?.setItem(KEY, JSON.stringify(draft));
  } catch {
    // 저장 공간이 없거나 막혀 있어도 설문은 계속할 수 있다.
  }
}

export function clearDraft(storage: Storage | undefined = safeSessionStorage()): void {
  try {
    storage?.removeItem(KEY);
  } catch {
    // 무시한다.
  }
}

function safeSessionStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.sessionStorage;
  } catch {
    return undefined;
  }
}

/** 손으로 고친 값이나 예전 형식이 섞여 있어도 올바른 답만 남긴다. */
function sanitize(value: unknown): SurveyAnswers {
  if (typeof value !== "object" || value === null) {
    return {};
  }
  const input = value as Record<string, unknown>;
  const answers: SurveyAnswers = {};
  for (const step of STEPS) {
    const answer = input[step];
    if (step.endsWith("Days")) {
      if (Number.isInteger(answer) && (answer as number) >= 0 && (answer as number) <= 7) {
        answers[step as "vigorousDays"] = answer as number;
      }
    } else if (isTimeAnswer(answer)) {
      answers[step as "vigorousTime"] = answer;
    }
  }
  return answers;
}

function isTimeAnswer(value: unknown): value is SurveyAnswers["vigorousTime"] {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const answer = value as { kind?: unknown; minutes?: unknown };
  if (answer.kind === "unknown") {
    return true;
  }
  return (
    answer.kind === "minutes" &&
    Number.isInteger(answer.minutes) &&
    (answer.minutes as number) >= 0 &&
    (answer.minutes as number) <= 1440
  );
}
