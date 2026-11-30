import type { Diagnosis, DiagnosisRequest, Problem } from "@/lib/diagnosis";

export type SubmitResult =
  | { kind: "saved"; diagnosis: Diagnosis }
  | { kind: "review"; totalMinutesPerDay: number }
  | { kind: "rateLimited"; retryAfterSeconds: number }
  | { kind: "verificationFailed" }
  | { kind: "unavailable" }
  | { kind: "invalid" }
  | { kind: "network" };

/** 진단을 /api 프록시로 보내고, 화면이 보여줄 상황으로 바꾼다. */
export async function submitDiagnosis(
  request: DiagnosisRequest,
  fetchImpl: typeof fetch = fetch,
): Promise<SubmitResult> {
  let response: Response;
  try {
    response = await fetchImpl("/api/diagnoses", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(request),
      credentials: "same-origin",
    });
  } catch {
    return { kind: "network" };
  }

  if (response.status === 201) {
    try {
      return { kind: "saved", diagnosis: (await response.json()) as Diagnosis };
    } catch {
      // 저장은 됐지만 응답을 끝까지 받지 못했다. 결과 주소를 모르므로 연결 오류로 안내한다.
      return { kind: "network" };
    }
  }

  const problem = await readProblem(response);
  switch (problem.code) {
    case "DAILY_TOTAL_REVIEW":
      return { kind: "review", totalMinutesPerDay: problem.totalMinutesPerDay ?? 0 };
    case "RATE_LIMITED":
      return { kind: "rateLimited", retryAfterSeconds: retryAfterSeconds(response) };
    case "HUMAN_VERIFICATION_FAILED":
      return { kind: "verificationFailed" };
    case "VALIDATION_FAILED":
      return { kind: "invalid" };
    default:
      return response.status === 400 ? { kind: "invalid" } : { kind: "unavailable" };
  }
}

async function readProblem(response: Response): Promise<Problem> {
  try {
    return { ...((await response.json()) as Problem), status: response.status };
  } catch {
    return { status: response.status };
  }
}

function retryAfterSeconds(response: Response): number {
  const value = Number(response.headers.get("retry-after"));
  return Number.isFinite(value) && value > 0 ? value : 60;
}
