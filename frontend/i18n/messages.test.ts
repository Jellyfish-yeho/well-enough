import { expect, test } from "vitest";
import en from "./messages/en.json";
import ko from "./messages/ko.json";

function keys(value: unknown, prefix = ""): string[] {
  if (typeof value !== "object" || value === null) {
    return [prefix];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    keys(child, prefix ? `${prefix}.${key}` : key),
  );
}

function placeholders(message: string): string[] {
  return [...message.matchAll(/\{(\w+)/g)].map((match) => match[1]).sort();
}

test("두 언어의 문구 키가 같다", () => {
  expect(keys(en).sort()).toEqual(keys(ko).sort());
});

test("같은 문구는 같은 변수를 쓴다", () => {
  const get = (messages: unknown, path: string) =>
    path.split(".").reduce<unknown>((node, key) => (node as Record<string, unknown>)[key], messages);
  for (const path of keys(ko)) {
    const korean = get(ko, path) as string;
    const english = get(en, path) as string;
    expect(new Set(placeholders(english)), path).toEqual(new Set(placeholders(korean)));
  }
});
