import { describe, expect, test } from "vitest";
import { buildContentSecurityPolicy, createNonce } from "./csp";

describe("buildContentSecurityPolicy", () => {
  test("nonce가 있는 스크립트와 Turnstile만 허용한다", () => {
    const policy = buildContentSecurityPolicy("abc", false);

    expect(policy).toContain(
      "script-src 'self' 'nonce-abc' 'strict-dynamic' https://challenges.cloudflare.com",
    );
    expect(policy).toContain("frame-src https://challenges.cloudflare.com");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
  });

  test("운영에는 unsafe-eval과 unsafe-inline이 없다", () => {
    const policy = buildContentSecurityPolicy("abc", false);

    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toContain("unsafe-inline");
    expect(policy).toContain("upgrade-insecure-requests");
  });

  test("개발 모드에만 unsafe-eval을 허용한다", () => {
    expect(buildContentSecurityPolicy("abc", true)).toContain("'unsafe-eval'");
  });
});

test("nonce는 매번 다르다", () => {
  expect(createNonce()).not.toBe(createNonce());
  expect(createNonce().length).toBeGreaterThanOrEqual(22);
});
