import type messages from "./i18n/messages/ko.json";
import type { Locale } from "./i18n/locales";

// 문구 키를 잘못 쓰면 타입 검사에서 걸리게 한다.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
