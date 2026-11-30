export const themes = ["light", "dark"] as const;

export type Theme = (typeof themes)[number];

/** 사용자가 고른 테마를 기억하는 쿠키. 없으면 운영체제 설정을 따른다. */
export const THEME_COOKIE = "theme";

export function isTheme(value: string | undefined | null): value is Theme {
  return themes.some((theme) => theme === value);
}

/**
 * 고른 테마가 없을 때 첫 화면을 그리기 전에 운영체제 설정을 적용한다.
 * 화면이 밝게 번쩍였다가 어두워지는 것을 막는다.
 */
export const SYSTEM_THEME_SCRIPT = `(function(){try{var d=document.documentElement;if(!d.dataset.theme){d.dataset.theme=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}}catch(e){}})();`;
