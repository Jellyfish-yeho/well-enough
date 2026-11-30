/**
 * 브라우저의 /api 요청을 백엔드(Spring Boot)로 전달한다.
 * 브라우저는 서비스 주소 하나만 상대하고, 백엔드 주소와 비밀값은 서버에만 있다.
 *
 * - 정해진 경로만 전달한다. 나머지는 404.
 * - 다른 사이트에서 보낸 쓰기 요청(Origin이 다름)은 거절한다.
 * - 익명 ID 쿠키만 전달하고, 백엔드가 준 쿠키는 브라우저에 그대로 돌려준다.
 */

export interface BackendConfig {
  url: string | undefined;
  proxySecret: string | undefined;
}

const ALLOWED_PATHS = [/^diagnoses$/, /^diagnoses\/[0-9a-f-]{36}$/];

const ALLOWED_METHODS = new Set(["GET", "POST"]);

const FORWARDED_COOKIES = new Set(["we_aid"]);

const RESPONSE_HEADERS = ["content-type", "retry-after", "location", "cache-control"];

/** 진단 요청은 1KB 안팎이다. 넉넉히 16KB까지만 받는다. */
const MAX_BODY_BYTES = 16 * 1024;

const TIMEOUT_MS = 10_000;

export async function forwardToBackend(
  request: Request,
  path: string[],
  config: BackendConfig,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const joined = path.join("/");
  if (!ALLOWED_PATHS.some((pattern) => pattern.test(joined))) {
    return problem(404, "NOT_FOUND");
  }
  if (!ALLOWED_METHODS.has(request.method)) {
    return problem(405, undefined, { Allow: [...ALLOWED_METHODS].join(", ") });
  }
  if (request.method !== "GET" && !isSameOrigin(request)) {
    return problem(403, "FORBIDDEN");
  }
  if (!config.url || !config.proxySecret) {
    console.error("BACKEND_URL or BACKEND_PROXY_SECRET is not set");
    return problem(503, "BACKEND_UNAVAILABLE");
  }

  let body: string | undefined;
  if (request.method === "POST") {
    const declaredLength = Number(request.headers.get("content-length") ?? "0");
    if (!Number.isFinite(declaredLength) || declaredLength > MAX_BODY_BYTES) {
      return problem(413);
    }
    const limited = await readLimited(request, MAX_BODY_BYTES);
    if (limited === null) {
      return problem(413);
    }
    body = limited;
  }

  const headers = new Headers({ Accept: "application/json", "X-Proxy-Secret": config.proxySecret });
  const contentType = request.headers.get("content-type");
  if (contentType) {
    headers.set("Content-Type", contentType);
  }
  const cookie = pickCookies(request.headers.get("cookie"));
  if (cookie) {
    headers.set("Cookie", cookie);
  }
  const clientIp = clientIpOf(request);
  if (clientIp) {
    headers.set("X-Client-IP", clientIp);
  }

  const search = new URL(request.url).search;
  let upstream: Response;
  try {
    upstream = await fetchImpl(`${config.url.replace(/\/$/, "")}/api/${joined}${search}`, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    console.error("Backend request failed", error);
    return problem(502, "BACKEND_UNAVAILABLE");
  }

  const responseHeaders = new Headers({ "Cache-Control": "no-store" });
  for (const name of RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) {
      responseHeaders.set(name, value);
    }
  }
  for (const setCookie of upstream.headers.getSetCookie()) {
    responseHeaders.append("Set-Cookie", setCookie);
  }
  return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
}

/**
 * 본문을 조금씩 읽다가 한도를 넘는 순간 읽기를 멈춘다.
 * Content-Length가 없거나(청크 전송) 거짓이어도 한도 이상은 메모리에 올리지 않는다.
 * @returns 한도를 넘으면 null
 */
async function readLimited(request: Request, limit: number): Promise<string | null> {
  if (!request.body) {
    return "";
  }
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    // 같은 사이트의 fetch는 POST에 Origin을 붙인다. 없으면 브라우저가 아닌 요청으로 보고 막는다.
    return false;
  }
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function pickCookies(header: string | null): string | undefined {
  if (!header) {
    return undefined;
  }
  const kept = header
    .split(";")
    .map((part) => part.trim())
    .filter((part) => FORWARDED_COOKIES.has(part.split("=")[0]));
  return kept.length > 0 ? kept.join("; ") : undefined;
}

/** Vercel은 x-forwarded-for의 첫 값을 실제 사용자 IP로 채운다. */
function clientIpOf(request: Request): string | undefined {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || undefined;
}

function problem(status: number, code?: string, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify({ type: "about:blank", status, ...(code ? { code } : {}) }), {
    status,
    headers: { "Content-Type": "application/problem+json", "Cache-Control": "no-store", ...extraHeaders },
  });
}
