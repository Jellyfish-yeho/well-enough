import { describe, expect, test } from "vitest";
import { isLocale, negotiateLocale } from "./locales";

describe("negotiateLocale", () => {
  test("직접 고른 언어가 브라우저 언어보다 먼저다", () => {
    expect(negotiateLocale("en", "ko-KR,ko;q=0.9")).toBe("en");
  });

  test("쿠키가 없으면 브라우저 언어를 따른다", () => {
    expect(negotiateLocale(undefined, "en-US,en;q=0.9,ko;q=0.8")).toBe("en");
    expect(negotiateLocale(undefined, "ko-KR,ko;q=0.9,en;q=0.8")).toBe("ko");
  });

  test("q 값이 큰 언어를 고른다", () => {
    expect(negotiateLocale(undefined, "ko;q=0.5,en;q=0.9")).toBe("en");
  });

  test("지원하지 않는 언어는 건너뛴다", () => {
    expect(negotiateLocale(undefined, "fr-FR,fr;q=0.9,en;q=0.5")).toBe("en");
  });

  test("q=0은 원하지 않는다는 뜻이다", () => {
    expect(negotiateLocale(undefined, "en;q=0,fr")).toBe("ko");
  });

  test("알 수 없으면 한국어로 보여준다", () => {
    expect(negotiateLocale(undefined, null)).toBe("ko");
    expect(negotiateLocale("jp", "*")).toBe("ko");
  });
});

test("isLocale은 지원하는 언어만 인정한다", () => {
  expect(isLocale("ko")).toBe(true);
  expect(isLocale("en")).toBe(true);
  expect(isLocale("EN")).toBe(false);
  expect(isLocale(undefined)).toBe(false);
});
