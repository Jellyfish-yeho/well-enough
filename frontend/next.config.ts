import path from "node:path";
import { loadEnvConfig } from "@next/env";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// 로컬 개발: 백엔드와 같은 레포 루트의 .env를 읽는다. 운영(Vercel)은 환경변수를 직접 넣는다.
// Next.js가 frontend/ 폴더 기준으로 먼저 읽어 결과를 캐시하므로, 다시 읽게 한다(forceReload).
// 이미 있는 환경변수는 .env 값으로 덮어쓰지 않는다.
loadEnvConfig(path.resolve(__dirname, ".."), process.env.NODE_ENV !== "production", console, true);

/** 모든 응답에 붙이는 보안 헤더. CSP는 요청마다 nonce가 달라서 proxy.ts에서 붙인다. */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

export default withNextIntl(nextConfig);
