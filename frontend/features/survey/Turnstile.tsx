"use client";

import Script from "next/script";
import { useTranslations } from "next-intl";
import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef, useState } from "react";
import { TURNSTILE_ORIGIN } from "@/security/csp";
import styles from "./survey.module.css";

interface TurnstileApi {
  render: (container: HTMLElement, options: Record<string, unknown>) => string;
  reset: (widgetId: string) => void;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

export interface TurnstileHandle {
  /** 토큰은 한 번만 쓸 수 있다. 검증에 실패하면 새 토큰을 받는다. */
  reset: () => void;
}

interface Props {
  siteKey: string;
  nonce: string | undefined;
  onToken: (token: string | null) => void;
  /** 위젯을 불러오지 못했거나 확인에 실패했다. */
  onError?: () => void;
  /** 새로고침해도 답이 남는지(임시 저장을 쓸 수 있는지). 안내 문구를 고른다. */
  answersKept: boolean;
}

/**
 * Cloudflare Turnstile 위젯. 대부분은 아무것도 누르지 않아도 통과하고(interaction-only),
 * 의심스러울 때만 확인 상자를 보여준다.
 *
 * @see https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/
 */
export const Turnstile = forwardRef<TurnstileHandle, Props>(function Turnstile({ siteKey, nonce, onToken, onError, answersKept }, ref) {
  const t = useTranslations("survey.verification");
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const onTokenRef = useRef(onToken);
  const onErrorRef = useRef(onError);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onTokenRef.current = onToken;
    onErrorRef.current = onError;
  }, [onToken, onError]);

  const render = useCallback(() => {
    if (!window.turnstile || !containerRef.current || widgetIdRef.current) {
      return;
    }
    widgetIdRef.current = window.turnstile.render(containerRef.current, {
      sitekey: siteKey,
      action: "diagnosis",
      size: "flexible",
      appearance: "interaction-only",
      theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
      callback: (token: string) => {
        setFailed(false);
        onTokenRef.current(token);
      },
      "expired-callback": () => onTokenRef.current(null),
      "error-callback": () => {
        setFailed(true);
        onTokenRef.current(null);
        onErrorRef.current?.();
      },
    });
  }, [siteKey]);

  useImperativeHandle(ref, () => ({
    reset() {
      onTokenRef.current(null);
      if (window.turnstile && widgetIdRef.current) {
        window.turnstile.reset(widgetIdRef.current);
      }
    },
  }));

  useEffect(() => {
    render();
    return () => {
      if (window.turnstile && widgetIdRef.current) {
        window.turnstile.remove(widgetIdRef.current);
      }
      widgetIdRef.current = null;
    };
  }, [render]);

  return (
    <div className={styles.turnstile}>
      <Script
        src={`${TURNSTILE_ORIGIN}/turnstile/v0/api.js?render=explicit`}
        strategy="afterInteractive"
        nonce={nonce}
        onReady={render}
        onError={() => {
          setFailed(true);
          onErrorRef.current?.();
        }}
      />
      <div ref={containerRef} aria-label={t("label")} role="group" />
      {failed && (
        <div className={styles.unknownBox}>
          <p className={styles.error} role="alert">
            {t("failed")} {answersKept ? t("answersKept") : t("answersLost")}
          </p>
          {/* 스크립트 로드에 실패하면 같은 페이지에서는 다시 불러오지 않는다. 임시 저장을 쓸 수 있으면 새로고침해도 답이 남는다. */}
          <button type="button" className={styles.linkButton} onClick={() => window.location.reload()}>
            {t("retry")}
          </button>
        </div>
      )}
    </div>
  );
});
