export const locales = ["ko", "en"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "ko";

/** 사용자가 고른 언어를 기억하는 쿠키. next-intl과 같은 이름을 쓴다. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export function isLocale(value: string | undefined | null): value is Locale {
  return locales.some((locale) => locale === value);
}

/**
 * 첫 방문 언어를 정한다. 직접 고른 언어(쿠키)가 먼저이고, 없으면 브라우저 언어를 따른다.
 * 둘 다 지원하지 않는 언어면 한국어로 보여준다.
 */
export function negotiateLocale(
  cookieValue: string | undefined,
  acceptLanguage: string | null,
): Locale {
  if (isLocale(cookieValue)) {
    return cookieValue;
  }
  const preferred = parseAcceptLanguage(acceptLanguage);
  for (const tag of preferred) {
    const base = tag.split("-")[0];
    if (isLocale(base)) {
      return base;
    }
  }
  return defaultLocale;
}

/** "en-US,en;q=0.9,ko;q=0.8" → ["en-us", "en", "ko"] (q 값이 큰 순서) */
function parseAcceptLanguage(header: string | null): string[] {
  if (!header) {
    return [];
  }
  return header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const qParam = params.find((param) => param.trim().startsWith("q="));
      const q = qParam ? Number.parseFloat(qParam.trim().slice(2)) : 1;
      return { tag: tag.trim().toLowerCase(), q: Number.isNaN(q) ? 0 : q, index };
    })
    .filter(({ tag, q }) => tag.length > 0 && tag !== "*" && q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index)
    .map(({ tag }) => tag);
}

/** 주소에서 받은 언어 값. 레이아웃이 이미 확인했으므로, 지원하지 않는 값은 오지 않는다. */
export function resolveLocale(value: string): Locale {
  return isLocale(value) ? value : defaultLocale;
}
