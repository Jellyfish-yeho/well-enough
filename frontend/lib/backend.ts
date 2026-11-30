import "server-only";
import { type Diagnosis, isDiagnosisId } from "./diagnosis";

/**
 * 서버 컴포넌트에서 백엔드를 직접 부른다. 브라우저를 거치지 않으므로 /api 프록시를 쓰지 않는다.
 * @returns 진단이 없거나 다른 사람의 진단이면 null
 */
export async function fetchDiagnosis(id: string, anonymousId: string | undefined): Promise<Diagnosis | null> {
  const url = process.env.BACKEND_URL;
  const secret = process.env.BACKEND_PROXY_SECRET;
  if (!isDiagnosisId(id) || !anonymousId) {
    return null;
  }
  if (!url || !secret) {
    throw new Error("BACKEND_URL or BACKEND_PROXY_SECRET is not set");
  }
  const response = await fetch(`${url.replace(/\/$/, "")}/api/diagnoses/${id}`, {
    headers: {
      Accept: "application/json",
      "X-Proxy-Secret": secret,
      Cookie: `we_aid=${encodeURIComponent(anonymousId)}`,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status === 404 || response.status === 400) {
    return null;
  }
  if (!response.ok) {
    throw new Error(`Backend responded ${response.status}`);
  }
  return (await response.json()) as Diagnosis;
}
