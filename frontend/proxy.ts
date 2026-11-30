import { type NextRequest, NextResponse } from "next/server";
import { LOCALE_COOKIE, isLocale, negotiateLocale } from "./i18n/locales";
import { buildContentSecurityPolicy, createNonce } from "./security/csp";

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

/**
 * 모든 화면 요청의 입구.
 * 1. 주소에 언어가 없으면 고른 언어(쿠키)나 브라우저 언어로 보낸다. 예: / → /ko
 * 2. 요청마다 새 nonce로 CSP를 만든다.
 * 3. 주소의 언어를 쿠키에 기억한다.
 *
 * @see https://nextjs.org/docs/app/api-reference/file-conventions/proxy
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const segment = pathname.split("/")[1];

  if (!isLocale(segment)) {
    const locale = negotiateLocale(
      request.cookies.get(LOCALE_COOKIE)?.value,
      request.headers.get("accept-language"),
    );
    const url = request.nextUrl.clone();
    url.pathname = `/${locale}${pathname === "/" ? "" : pathname}`;
    return NextResponse.redirect(url);
  }

  const nonce = createNonce();
  const policy = buildContentSecurityPolicy(nonce, process.env.NODE_ENV === "development");
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", policy);
  if (request.cookies.get(LOCALE_COOKIE)?.value !== segment) {
    response.cookies.set(LOCALE_COOKIE, segment, {
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
      sameSite: "lax",
    });
  }
  return response;
}

export const config = {
  matcher: [
    {
      // /api, Next.js 정적 파일, 확장자가 있는 파일(robots.txt, icon.svg 등)은 건너뛴다.
      source: "/((?!api|_next/static|_next/image|.*\\..*).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
