import { defineConfig, devices } from "@playwright/test";

/**
 * 화면 동작 테스트. 백엔드와 DB가 먼저 켜져 있어야 한다(README "화면 동작 테스트" 참고).
 * 프론트는 운영 빌드(next start)로 띄워, 실제 배포와 같은 CSP·보안 헤더에서 확인한다.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    locale: "ko-KR",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run start -- --port ${PORT}`,
    url: `http://localhost:${PORT}/ko`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
