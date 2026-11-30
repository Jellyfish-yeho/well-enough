import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

// 디자인 토큰의 원본은 design/tokens.css(Figma와 동기화)다. 프론트는 복사본을 쓴다.
test("프론트의 토큰이 디자인 토큰 원본과 같다", () => {
  const read = (file: string) => readFileSync(path.resolve(__dirname, file), "utf8").replace(/\r\n/g, "\n");

  expect(read("./tokens.css")).toBe(read("../../design/tokens.css"));
});
