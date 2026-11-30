import { describe, expect, test, vi } from "vitest";
import { forwardToBackend } from "./forward";

const CONFIG = { url: "http://backend:8080/", proxySecret: "secret" };
const ID = "b7eac4cf-bd4a-43af-9709-2725a92f9b78";

function backendReturning(response: Response) {
  return vi.fn<typeof fetch>().mockResolvedValue(response);
}

function post(body: string, headers: Record<string, string> = {}) {
  return new Request("https://well-enough.test/api/diagnoses", {
    method: "POST",
    body,
    headers: { host: "well-enough.test", origin: "https://well-enough.test", "content-type": "application/json", ...headers },
  });
}

describe("forwardToBackend", () => {
  test("비밀값, 사용자 IP, 익명 ID 쿠키만 붙여 전달한다", async () => {
    const backend = backendReturning(new Response("{}", { status: 201 }));
    const request = post('{"a":1}', {
      cookie: "theme=dark; we_aid=abc; NEXT_LOCALE=ko",
      "x-forwarded-for": "203.0.113.7, 10.0.0.1",
    });

    await forwardToBackend(request, ["diagnoses"], CONFIG, backend);

    const [url, init] = backend.mock.calls[0];
    const headers = new Headers(init?.headers);
    expect(url).toBe("http://backend:8080/api/diagnoses");
    expect(init?.method).toBe("POST");
    expect(init?.body).toBe('{"a":1}');
    expect(headers.get("X-Proxy-Secret")).toBe("secret");
    expect(headers.get("X-Client-IP")).toBe("203.0.113.7");
    expect(headers.get("Cookie")).toBe("we_aid=abc");
  });

  test("백엔드의 상태 코드, 쿠키, Retry-After를 돌려준다", async () => {
    const upstream = new Response('{"code":"RATE_LIMITED"}', {
      status: 429,
      headers: { "content-type": "application/problem+json", "retry-after": "60", "x-internal": "hide" },
    });
    upstream.headers.append("set-cookie", "we_aid=new; Path=/; HttpOnly");

    const response = await forwardToBackend(post("{}"), ["diagnoses"], CONFIG, backendReturning(upstream));

    expect(response.status).toBe(429);
    expect(response.headers.get("retry-after")).toBe("60");
    expect(response.headers.get("set-cookie")).toContain("we_aid=new");
    expect(response.headers.get("x-internal")).toBeNull();
    expect(await response.json()).toEqual({ code: "RATE_LIMITED" });
  });

  test("정해진 경로만 전달한다", async () => {
    const backend = backendReturning(new Response("{}"));
    const get = (path: string[]) =>
      forwardToBackend(new Request(`https://well-enough.test/api/${path.join("/")}`), path, CONFIG, backend);

    expect((await get(["diagnoses", ID])).status).toBe(200);
    expect((await get(["actuator", "health"])).status).toBe(404);
    expect((await get(["diagnoses", "..", "admin"])).status).toBe(404);
    expect(backend).toHaveBeenCalledTimes(1);
  });

  test("다른 사이트에서 보낸 POST는 거절한다", async () => {
    const backend = backendReturning(new Response("{}"));

    const crossSite = await forwardToBackend(post("{}", { origin: "https://evil.test" }), ["diagnoses"], CONFIG, backend);
    const noOrigin = await forwardToBackend(
      new Request("https://well-enough.test/api/diagnoses", { method: "POST", body: "{}", headers: { host: "well-enough.test" } }),
      ["diagnoses"],
      CONFIG,
      backend,
    );

    expect(crossSite.status).toBe(403);
    expect(noOrigin.status).toBe(403);
    expect(backend).not.toHaveBeenCalled();
  });

  test("허용하지 않은 메서드는 405", async () => {
    const request = new Request("https://well-enough.test/api/diagnoses", { method: "DELETE" });

    const response = await forwardToBackend(request, ["diagnoses"], CONFIG, backendReturning(new Response()));

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("GET, POST");
  });

  test("너무 큰 요청은 보내지 않는다", async () => {
    const backend = backendReturning(new Response("{}"));

    const response = await forwardToBackend(post("x".repeat(16 * 1024 + 1)), ["diagnoses"], CONFIG, backend);
    const declared = await forwardToBackend(post("{}", { "content-length": "999999" }), ["diagnoses"], CONFIG, backend);

    expect(response.status).toBe(413);
    expect(declared.status).toBe(413);
    expect(backend).not.toHaveBeenCalled();
  });

  test("길이를 밝히지 않은 큰 본문도 한도에서 읽기를 멈춘다", async () => {
    const backend = backendReturning(new Response("{}"));
    let pulled = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled++;
        controller.enqueue(new Uint8Array(4096));
      },
    });
    const request = new Request("https://well-enough.test/api/diagnoses", {
      method: "POST",
      body: endless,
      duplex: "half",
      headers: { host: "well-enough.test", origin: "https://well-enough.test" },
    } as RequestInit);

    const response = await forwardToBackend(request, ["diagnoses"], CONFIG, backend);

    expect(response.status).toBe(413);
    expect(pulled).toBeLessThan(10);
    expect(backend).not.toHaveBeenCalled();
  });

  test("잘못된 Content-Length는 거절한다", async () => {
    const response = await forwardToBackend(
      post("{}", { "content-length": "abc" }),
      ["diagnoses"],
      CONFIG,
      backendReturning(new Response("{}")),
    );

    expect(response.status).toBe(413);
  });

  test("설정이 없거나 백엔드에 연결하지 못하면 원인을 숨기고 알린다", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});

    const missing = await forwardToBackend(post("{}"), ["diagnoses"], { url: undefined, proxySecret: "s" });
    const down = await forwardToBackend(
      post("{}"),
      ["diagnoses"],
      CONFIG,
      vi.fn<typeof fetch>().mockRejectedValue(new TypeError("connect ECONNREFUSED 10.0.0.5")),
    );

    expect(missing.status).toBe(503);
    expect(down.status).toBe(502);
    expect(await down.text()).not.toContain("10.0.0.5");
  });
});
