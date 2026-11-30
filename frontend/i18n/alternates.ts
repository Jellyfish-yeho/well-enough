import { locales } from "./locales";

/** 같은 화면의 다른 언어 주소. 검색엔진이 번역본을 서로 연결하게 한다. 예: "/about" → { ko: "/ko/about", en: "/en/about" } */
export function languageAlternates(path: string): Record<string, string> {
  return Object.fromEntries(locales.map((locale) => [locale, `/${locale}${path}`]));
}
