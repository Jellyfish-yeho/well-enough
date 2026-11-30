/** 백엔드 진단 API의 요청·응답 형식. 판정 계산은 백엔드만 한다. */

export type AerobicVerdict = "UNDER" | "MET" | "PLUS" | "NOT_JUDGEABLE";

export type NotJudgeableReason = "UNKNOWN_TIME" | "DAILY_TOTAL_EXCEEDED";

/** 시간이 null이면: 일수가 0이면 묻지 않음, 1 이상이면 "모르겠다". */
export interface ActivityAnswer {
  days: number;
  minutesPerDay: number | null;
}

export interface DiagnosisAnswers {
  vigorous: ActivityAnswer;
  moderate: ActivityAnswer;
  walking: ActivityAnswer;
  sittingMinutesPerDay: number | null;
  strengthDays: number;
}

export interface DiagnosisRequest extends DiagnosisAnswers {
  dailyTotalConfirmed: boolean;
  turnstileToken: string;
}

export interface Diagnosis {
  id: string;
  createdAt: string;
  answers: DiagnosisAnswers;
  aerobic: {
    verdict: AerobicVerdict;
    convertedMinutes: number | null;
    shortfallMinutes: number | null;
    notJudgeableReason: NotJudgeableReason | null;
    targetMinutes: number;
    moderateMinutes: number | null;
    vigorousMinutes: number | null;
  };
  strength: {
    days: number;
    met: boolean;
    targetDays: number;
  };
}

/** 오류 응답(RFC 9457 Problem Details)의 code. */
export type ProblemCode =
  | "DAILY_TOTAL_REVIEW"
  | "RATE_LIMITED"
  | "HUMAN_VERIFICATION_FAILED"
  | "HUMAN_VERIFICATION_UNAVAILABLE"
  | "VALIDATION_FAILED"
  | "NOT_FOUND"
  | "FORBIDDEN"
  | "BACKEND_UNAVAILABLE";

export interface Problem {
  status: number;
  code?: ProblemCode;
  totalMinutesPerDay?: number;
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isDiagnosisId(value: string): boolean {
  return UUID_PATTERN.test(value);
}
