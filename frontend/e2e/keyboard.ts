import { type Locator, type Page, expect } from "@playwright/test";

/** 마우스 없이 Tab 키만으로 대상에 초점을 옮긴다. 너무 멀면 실패한다. */
export async function tabTo(page: Page, target: Locator, maxPresses = 30): Promise<void> {
  for (let presses = 0; presses < maxPresses; presses++) {
    if (await target.evaluate((element) => element === document.activeElement).catch(() => false)) {
      return;
    }
    await page.keyboard.press("Tab");
  }
  await expect(target, `Tab을 ${maxPresses}번 눌러도 초점이 가지 않았다`).toBeFocused();
}

/** 일수 문항: 라디오 묶음으로 들어가 화살표로 고른 뒤 Enter로 다음 문항으로 간다. */
export async function answerDays(page: Page, days: number): Promise<void> {
  await tabTo(page, page.getByRole("radio").first());
  await page.keyboard.press("Space");
  for (let index = 0; index < days; index++) {
    await page.keyboard.press("ArrowRight");
  }
  await expect(page.getByRole("radio").nth(days)).toBeChecked();
  await page.keyboard.press("Enter");
}

/** 시간 문항: 자주 쓰는 값 버튼을 누르고 "다음"으로 간다. */
export async function answerPreset(page: Page, label: string): Promise<void> {
  const preset = page.getByRole("button", { name: label, exact: true });
  await tabTo(page, preset);
  await page.keyboard.press("Space");
  await expect(preset).toHaveAttribute("aria-pressed", "true");
  await tabTo(page, page.getByRole("button", { name: /^(다음|결과 보기)$/ }));
  await page.keyboard.press("Enter");
}

/** 시간 문항: 시간·분 칸에 직접 입력하고 Enter로 다음 문항으로 간다. */
export async function answerTyped(page: Page, hours: string, minutes: string): Promise<void> {
  const hoursInput = page.getByRole("textbox", { name: "시간" });
  await tabTo(page, hoursInput);
  await page.keyboard.type(hours);
  await page.keyboard.press("Tab");
  await page.keyboard.type(minutes);
  await page.keyboard.press("Enter");
}

export async function expectQuestion(page: Page, number: number): Promise<void> {
  await expect(page.getByText(`8문항 중 ${number}번째`)).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
}
