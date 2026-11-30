import { expect, test } from "vitest";
import { languageAlternates } from "./alternates";

test("화면마다 언어별 주소를 만든다", () => {
  expect(languageAlternates("")).toEqual({ ko: "/ko", en: "/en" });
  expect(languageAlternates("/about")).toEqual({ ko: "/ko/about", en: "/en/about" });
});
