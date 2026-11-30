import { describe, expect, test } from "vitest";
import { clearDraft, isDraftStorageAvailable, loadDraft, saveDraft } from "./draft";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, value),
  };
}

describe("임시 저장", () => {
  test("저장한 답을 불러와 이어 할 문항을 연다", () => {
    const storage = memoryStorage();
    saveDraft({ step: "moderateDays", answers: { vigorousDays: 0, moderateDays: 3 } }, storage);

    expect(loadDraft(storage)).toEqual({
      step: "moderateTime",
      answers: { vigorousDays: 0, moderateDays: 3 },
    });
  });

  test("지우면 처음부터 시작한다", () => {
    const storage = memoryStorage();
    saveDraft({ step: "moderateDays", answers: { vigorousDays: 1 } }, storage);

    clearDraft(storage);

    expect(loadDraft(storage)).toEqual({ step: "vigorousDays", answers: {} });
  });

  test("잘못된 값은 버린다", () => {
    const storage = memoryStorage();
    storage.setItem(
      "well-enough.survey.v1",
      JSON.stringify({
        answers: {
          vigorousDays: 9,
          moderateDays: 2,
          moderateTime: { kind: "minutes", minutes: -5 },
          walkingTime: { kind: "unknown" },
          extra: "x",
        },
      }),
    );

    expect(loadDraft(storage).answers).toEqual({ moderateDays: 2, walkingTime: { kind: "unknown" } });
  });

  test("깨진 저장값이나 저장소가 없어도 동작한다", () => {
    const storage = memoryStorage();
    storage.setItem("well-enough.survey.v1", "{not json");

    expect(loadDraft(storage).answers).toEqual({});
    expect(loadDraft(null).answers).toEqual({});
    expect(() => saveDraft({ step: "vigorousDays", answers: {} }, null)).not.toThrow();
    expect(saveDraft({ step: "vigorousDays", answers: {} }, null)).toBe(false);
    expect(saveDraft({ step: "vigorousDays", answers: {} }, storage)).toBe(true);
  });
});

test("임시 저장을 쓸 수 있는지 미리 안다", () => {
  const blocked = {
    setItem: () => {
      throw new DOMException("blocked", "SecurityError");
    },
  } as unknown as Storage;

  expect(isDraftStorageAvailable(null)).toBe(false);
  expect(isDraftStorageAvailable(blocked)).toBe(false);
});
