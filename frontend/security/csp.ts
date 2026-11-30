/** Cloudflare Turnstile 위젯이 쓰는 주소. 스크립트와 iframe을 여기서 불러온다. */
export const TURNSTILE_ORIGIN = "https://challenges.cloudflare.com";

/**
 * 페이지마다 새 nonce를 넣은 Content-Security-Policy.
 * nonce가 붙은 스크립트만 실행되므로, 주입된 스크립트(XSS)는 실행되지 않는다.
 *
 * @see https://nextjs.org/docs/app/guides/content-security-policy
 * @see https://developers.cloudflare.com/turnstile/reference/content-security-policy/
 */
export function buildContentSecurityPolicy(nonce: string, isDevelopment: boolean): string {
  const directives = [
    "default-src 'self'",
    // 개발 모드의 React는 오류 위치를 보여주려고 eval을 쓴다. 운영에는 넣지 않는다.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' ${TURNSTILE_ORIGIN}${isDevelopment ? " 'unsafe-eval'" : ""}`,
    `style-src 'self' 'nonce-${nonce}'`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    `frame-src ${TURNSTILE_ORIGIN}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (!isDevelopment) {
    directives.push("upgrade-insecure-requests");
  }
  return directives.join("; ");
}

/** 추측할 수 없는 1회용 값. */
export function createNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes));
}
