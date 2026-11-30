import AxeBuilder from "@axe-core/playwright";
import { type Page, expect, test } from "@playwright/test";
import { answerDays, answerPreset, answerTyped, expectQuestion, tabTo } from "./keyboard";

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
}

async function startFromLanding(page: Page) {
  await page.goto("/ko");
  await expectNoAxeViolations(page);
  await tabTo(page, page.getByRole("link", { name: "진단 시작" }));
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ko\/diagnosis$/);
}

test("키보드만으로 랜딩 → 설문 → 결과를 끝낸다", async ({ page }) => {
  await startFromLanding(page);

  await answerDays(page, 2); // 1. 격렬한 활동 2일
  await expectQuestion(page, 2);
  await expectNoAxeViolations(page);
  await answerPreset(page, "30분"); // 2. 하루 30분
  await expectQuestion(page, 3);
  await answerDays(page, 1); // 3. 중간정도 1일
  await expectQuestion(page, 4);
  await answerTyped(page, "", "50"); // 4. 하루 50분
  await expectQuestion(page, 5);
  await answerDays(page, 5); // 5. 걷기 5일
  await answerPreset(page, "20분"); // 6. 하루 20분
  await answerPreset(page, "8시간"); // 7. 앉아 있던 시간 하루 8시간
  await expectQuestion(page, 8);
  await answerDays(page, 1); // 8. 근력운동 1일 → 제출

  await expect(page).toHaveURL(/\/ko\/result\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "진단 결과" })).toBeVisible();
  // 환산 = 중간정도 50 + 격렬한 60 × 2 = 170분 → 충족
  await expect(page.getByText("WHO 권장 기준을 채웠어요")).toBeVisible();
  await expect(page.getByText("환산 시간 170분 / 기준 150분")).toBeVisible();
  await expect(page.getByRole("img", { name: /환산 시간 170분/ })).toBeVisible();
  await expect(page.getByText("주 1일 / 기준 주 2일")).toBeVisible();
  await expect(page.getByText("주 5일, 하루 20분")).toBeVisible();
  await expectNoAxeViolations(page);
});

test("0일이면 시간 문항을 건너뛰고, 이전으로 돌아갈 수 있다", async ({ page }) => {
  await startFromLanding(page);

  await answerDays(page, 0);
  await expectQuestion(page, 3);
  await tabTo(page, page.getByRole("button", { name: "이전" }));
  await page.keyboard.press("Enter");
  await expectQuestion(page, 1);
  await expect(page.getByRole("radio", { name: "0일" })).toBeChecked();
});

test("시간을 모르면 한 번 권한 뒤 판정 불가로 보여준다", async ({ page }) => {
  await startFromLanding(page);

  await answerDays(page, 3);
  await tabTo(page, page.getByRole("button", { name: "잘 모르겠어요" }));
  await page.keyboard.press("Enter");
  await expect(page.getByText(/대략이라도 괜찮아요/)).toBeVisible();
  await tabTo(page, page.getByRole("button", { name: "그래도 모르겠어요" }));
  await page.keyboard.press("Enter");
  await expect(page.getByText(/모르겠다고 답했어요/)).toBeVisible();
  await tabTo(page, page.getByRole("button", { name: "다음" }));
  await page.keyboard.press("Enter");

  await answerDays(page, 0);
  await answerDays(page, 0);
  await answerPreset(page, "8시간");
  await answerDays(page, 2);

  await expect(page.getByText("유산소는 판정할 수 없어요")).toBeVisible();
  await expect(page.getByText(/시간을 모른다고 답해서/)).toBeVisible();
  await expect(page.getByText("주 2일 / 기준 주 2일")).toBeVisible();
});

test("하루 합계가 16시간을 넘으면 확인하고, 맞다고 하면 판정 불가로 저장한다", async ({ page }) => {
  await startFromLanding(page);

  await answerDays(page, 1);
  await answerTyped(page, "10", "0");
  await answerDays(page, 1);
  await answerTyped(page, "7", "0");
  await answerDays(page, 0);
  await answerPreset(page, "3시간");
  await answerDays(page, 0);

  await expect(page.getByRole("heading", { name: "입력한 값을 확인해 주세요" })).toBeFocused();
  await expect(page.getByText(/하루 17시간이에요/)).toBeVisible();
  await tabTo(page, page.getByRole("button", { name: "맞아요" }));
  await page.keyboard.press("Enter");

  await expect(page.getByText(/하루 활동 합계가 16시간을 넘어서/)).toBeVisible();
});

test("입력이 없으면 다음으로 가지 않고 이유를 알린다", async ({ page }) => {
  await startFromLanding(page);

  await tabTo(page, page.getByRole("button", { name: "다음" }));
  await page.keyboard.press("Enter");

  await expect(page.getByRole("alert").filter({ hasText: "일수를 골라 주세요" })).toBeVisible();
  await expect(page.getByRole("group", { name: /격렬한 신체 활동/ })).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByText("8문항 중 1번째")).toBeVisible();
});

test("고른 언어와 테마를 기억한다", async ({ page }) => {
  await page.goto("/ko");
  await page.getByRole("link", { name: "English" }).click();
  await expect(page).toHaveURL(/\/en$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Did you move enough?");

  const toggle = page.getByRole("button", { name: "Dark" });
  const before = await toggle.getAttribute("aria-pressed");
  await toggle.click();
  await expect(toggle).not.toHaveAttribute("aria-pressed", before ?? "");

  await page.goto("/");
  await expect(page).toHaveURL(/\/en$/);
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  expect(theme).toBe(before === "true" ? "light" : "dark");
});

test("저장한 결과는 진단한 브라우저에서만 볼 수 있다", async ({ page, browser }) => {
  await startFromLanding(page);
  await answerDays(page, 0);
  await answerDays(page, 0);
  await answerDays(page, 0);
  await answerPreset(page, "8시간");
  await answerDays(page, 0);
  await expect(page).toHaveURL(/\/ko\/result\/[0-9a-f-]{36}$/);
  const resultUrl = page.url();

  const reload = await page.goto(resultUrl);
  expect(reload?.status()).toBe(200);

  const otherBrowser = await browser.newContext();
  const otherPage = await otherBrowser.newPage();
  const response = await otherPage.goto(resultUrl);
  expect(response?.status()).toBe(404);
  await expect(otherPage.getByRole("heading", { name: "페이지를 찾을 수 없어요" })).toBeVisible();
  await otherBrowser.close();
});

test("사람 확인 스크립트가 막혀도 제출이 멈추지 않고 새로고침을 안내한다", async ({ page }) => {
  await page.route("https://challenges.cloudflare.com/**", (route) => route.abort());
  await startFromLanding(page);
  await answerDays(page, 0);
  await answerDays(page, 0);
  await answerDays(page, 0);
  await answerPreset(page, "8시간");

  await expect(page.getByRole("button", { name: "새로고침해서 다시 시도" })).toBeVisible();
  await answerDays(page, 0);

  await expect(page.getByRole("button", { name: "결과 보기" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "이전" })).toBeEnabled();
  await expect(page.getByRole("alert").filter({ hasText: "자동 제출 방지 확인에 실패했어요" }).first()).toBeVisible();
  await expect(page).toHaveURL(/\/ko\/diagnosis$/);
});

test("보안 헤더를 붙인다", async ({ request }) => {
  const response = await request.get("/ko");
  const headers = response.headers();

  expect(headers["content-security-policy"]).toContain("'strict-dynamic'");
  expect(headers["content-security-policy"]).not.toContain("unsafe-inline");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-powered-by"]).toBeUndefined();
});

test("근거 안내, 영어, 다크 모드 화면도 접근성 검사를 통과한다", async ({ page }) => {
  await page.goto("/ko/about");
  await expect(page.getByRole("heading", { level: 1, name: "계산 근거와 개인정보" })).toBeVisible();
  await expect(page.getByText(/브라우저 익명 ID/)).toBeVisible();
  await expectNoAxeViolations(page);

  await page.emulateMedia({ colorScheme: "dark" });
  for (const path of ["/ko", "/en", "/en/about", "/ko/diagnosis"]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expectNoAxeViolations(page);
  }
});

test("robots.txt는 API와 결과 화면을 수집하지 않게 한다", async ({ request }) => {
  const response = await request.get("/robots.txt");

  expect(response.status()).toBe(200);
  const body = await response.text();
  expect(body).toContain("Disallow: /api/");
  expect(body).toContain("Disallow: /ko/result/");
});

test("언어 대체 링크는 화면별 절대 주소다", async ({ page }) => {
  await page.goto("/ko/about");

  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute(
    "href",
    "https://well-enough.haepari.dev/en/about",
  );
  await expect(page.locator('link[rel="alternate"][hreflang="ko"]')).toHaveAttribute(
    "href",
    "https://well-enough.haepari.dev/ko/about",
  );
});
