"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { type FormEvent, useEffect, useRef, useState, useSyncExternalStore } from "react";
import button from "@/components/ui/button.module.css";
import { DaysQuestion } from "./DaysQuestion";
import { type Draft, clearDraft, isDraftStorageAvailable, loadDraft, saveDraft } from "./draft";
import { formatDuration } from "./duration";
import {
  ACTIVITY_TIME_STEPS,
  STEPS,
  type StepId,
  type SurveyAnswers,
  answerDays,
  isActivityTimeStep,
  isAnswered,
  isDaysStep,
  isSkipped,
  nextStep,
  previousStep,
  stepNumber,
  toDiagnosisAnswers,
} from "./steps";
import { submitDiagnosis } from "./submit";
import styles from "./survey.module.css";
import { TimeQuestion } from "./TimeQuestion";
import { Turnstile, type TurnstileHandle } from "./Turnstile";

interface Props {
  locale: string;
  siteKey: string;
  nonce: string | undefined;
}

const subscribeNothing = () => () => {};

/** 임시 저장(sessionStorage)은 브라우저에만 있으므로, 브라우저에서만 설문을 그린다. */
export function Survey(props: Props) {
  const isBrowser = useSyncExternalStore(subscribeNothing, () => true, () => false);
  return isBrowser ? <SurveyForm {...props} /> : null;
}

const DEFINITIONS: Partial<Record<StepId, Array<"vigorous" | "moderate" | "tenMinutes" | "walking" | "sitting" | "strength">>> = {
  vigorousDays: ["vigorous", "tenMinutes"],
  moderateDays: ["moderate", "tenMinutes"],
  walkingDays: ["walking"],
  sittingTime: ["sitting"],
  strengthDays: ["strength"],
};

function SurveyForm({ locale, siteKey, nonce }: Props) {
  const t = useTranslations("survey");
  const durationT = useTranslations("duration");
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(() => loadDraft());
  const [showRequired, setShowRequired] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reviewTotal, setReviewTotal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const reviewRef = useRef<HTMLHeadingElement>(null);
  const turnstileRef = useRef<TurnstileHandle>(null);
  const isFirstStep = useRef(true);
  // 토큰을 기다리는 동안 보관하는 제출 내용. 제출을 누른 순간의 답을 그대로 보낸다.
  const pendingSubmit = useRef<{ dailyTotalConfirmed: boolean; answers: SurveyAnswers } | null>(null);
  const [answersKept] = useState(() => isDraftStorageAvailable());
  const verificationFailed = useRef(false);

  const { step, answers } = draft;
  const isLastStep = nextStep(step, answers) === null;
  const headingId = `question-${step}`;
  const errorId = `error-${step}`;
  const definitionsId = `definitions-${step}`;

  useEffect(() => {
    saveDraft(draft);
  }, [draft]);

  // 문항이 바뀌면 스크린리더가 새 문항을 읽도록 제목으로 초점을 옮긴다. 첫 화면은 그대로 둔다.
  useEffect(() => {
    if (isFirstStep.current) {
      isFirstStep.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  useEffect(() => {
    if (reviewTotal !== null) {
      reviewRef.current?.focus();
    }
  }, [reviewTotal]);

  function goTo(target: StepId) {
    setShowRequired(false);
    setError(null);
    setDraft((current) => ({ ...current, step: target }));
  }

  function handleNext(event: FormEvent) {
    event.preventDefault();
    if (submitting) {
      return;
    }
    if (!isAnswered(step, answers)) {
      setShowRequired(true);
      return;
    }
    const next = nextStep(step, answers);
    if (next) {
      goTo(next);
    } else {
      void submit(false);
    }
  }

  /** 사람 확인 토큰이 오면 미뤄 둔 제출을 이어서 한다. */
  function handleToken(nextToken: string | null) {
    setToken(nextToken);
    if (nextToken) {
      verificationFailed.current = false;
    }
    if (nextToken && pendingSubmit.current !== null) {
      const pending = pendingSubmit.current;
      pendingSubmit.current = null;
      void submit(pending.dailyTotalConfirmed, nextToken, pending.answers);
    }
  }

  function handleVerificationError() {
    verificationFailed.current = true;
    if (pendingSubmit.current !== null) {
      pendingSubmit.current = null;
      setSubmitting(false);
    }
  }

  async function submit(
    dailyTotalConfirmed: boolean,
    verifiedToken: string | null = token,
    submittedAnswers: SurveyAnswers = answers,
  ) {
    if (!verifiedToken && verificationFailed.current) {
      // 확인 위젯이 실패한 상태다. 토큰이 오지 않으므로 기다리지 않고 안내한다(위젯 아래에 새로고침 버튼이 있다).
      setError(t("verification.failed"));
      return;
    }
    setSubmitting(true);
    setError(null);
    if (!verifiedToken) {
      // 확인 위젯이 아직 준비 중이다. 토큰이 오면 handleToken이 이어서 보낸다.
      pendingSubmit.current = { dailyTotalConfirmed, answers: submittedAnswers };
      return;
    }
    const result = await submitDiagnosis({
      ...toDiagnosisAnswers(submittedAnswers),
      dailyTotalConfirmed,
      turnstileToken: verifiedToken,
    });
    switch (result.kind) {
      case "saved":
        clearDraft();
        router.push(`/${locale}/result/${result.diagnosis.id}`);
        return;
      case "review":
        setReviewTotal(result.totalMinutesPerDay);
        break;
      case "rateLimited":
        setError(t("errors.rateLimited", { minutes: Math.ceil(result.retryAfterSeconds / 60) }));
        break;
      case "verificationFailed":
        turnstileRef.current?.reset();
        setError(t("verification.failed"));
        break;
      case "invalid":
        turnstileRef.current?.reset();
        setError(t("errors.invalid"));
        break;
      case "network":
        setError(t("errors.network"));
        break;
      default:
        turnstileRef.current?.reset();
        setError(t("errors.unavailable"));
    }
    setSubmitting(false);
  }

  function fixAnswers() {
    setReviewTotal(null);
    goTo(ACTIVITY_TIME_STEPS.find((timeStep) => !isSkipped(timeStep, answers)) ?? STEPS[0]);
  }

  function restart() {
    clearDraft();
    setReviewTotal(null);
    setShowRequired(false);
    setError(null);
    setDraft({ step: STEPS[0], answers: {} });
    headingRef.current?.focus();
  }

  if (reviewTotal !== null) {
    return (
      <section className={styles.review} aria-labelledby="review-title">
        <h1 id="review-title" ref={reviewRef} tabIndex={-1} className={styles.question}>
          {t("review.title")}
        </h1>
        <p>{t("review.body", { total: formatDuration(reviewTotal, durationT) })}</p>
        <p className={styles.muted}>{t("review.confirmNote")}</p>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <div className={styles.actions}>
          <button type="button" className={`${button.button} ${button.secondary}`} onClick={fixAnswers} disabled={submitting}>
            {t("review.fix")}
          </button>
          <button
            type="button"
            className={`${button.button} ${button.primary}`}
            onClick={() => void submit(true)}
            disabled={submitting}
            aria-busy={submitting || undefined}
          >
            {submitting ? t("submitting") : t("review.confirm")}
          </button>
        </div>
        <Turnstile ref={turnstileRef} siteKey={siteKey} nonce={nonce} onToken={handleToken}
          onError={handleVerificationError}
          answersKept={answersKept}
        />
      </section>
    );
  }

  const definitions = DEFINITIONS[step];
  const previous = previousStep(step, answers);

  return (
    <form className={styles.survey} onSubmit={handleNext} noValidate>
      <div className={styles.progress}>
        <p id="survey-progress" className={styles.progressText}>
          <span className="visually-hidden">{t("surveyName")}, </span>
          {t("progress", { current: stepNumber(step), total: STEPS.length })}
        </p>
        <progress className={styles.progressBar} value={stepNumber(step)} max={STEPS.length} aria-hidden="true" />
      </div>

      {definitions && (
        <div id={definitionsId} className={styles.definitions}>
          {definitions.map((key) => (
            <p key={key}>{t(`definitions.${key}`)}</p>
          ))}
        </div>
      )}

      <h1
        id={headingId}
        ref={headingRef}
        tabIndex={-1}
        className={styles.question}
        aria-describedby="survey-progress"
      >
        {t(`questions.${step}`)}
      </h1>

      {isDaysStep(step) ? (
        <>
          <DaysQuestion
            labelledBy={headingId}
            describedBy={[definitions ? definitionsId : "", showRequired ? errorId : ""].filter(Boolean).join(" ") || undefined}
            value={answers[step]}
            invalid={showRequired && answers[step] === undefined}
            onChange={(days) => {
              setShowRequired(false);
              setDraft((current) => ({ ...current, answers: answerDays(current.answers, step, days) }));
            }}
          />
          {showRequired && answers[step] === undefined && (
            <p id={errorId} className={styles.error} role="alert">
              {t("days.required")}
            </p>
          )}
          {step !== "strengthDays" && <p className={styles.muted}>{t("days.skipNotice")}</p>}
        </>
      ) : (
        <TimeQuestion
          key={step}
          labelledBy={headingId}
          describedBy={definitions ? definitionsId : undefined}
          value={answers[step]}
          isActivity={isActivityTimeStep(step)}
          showRequired={showRequired}
          onChange={(answer) => {
            setShowRequired(false);
            setDraft((current) => {
              const nextAnswers = { ...current.answers, [step]: answer };
              if (answer === undefined) {
                delete nextAnswers[step];
              }
              return { ...current, answers: nextAnswers };
            });
          }}
        />
      )}

      {isLastStep && <Turnstile ref={turnstileRef} siteKey={siteKey} nonce={nonce} onToken={handleToken}
          onError={handleVerificationError}
          answersKept={answersKept}
        />}

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <div className={styles.actions}>
        {previous ? (
          <button
            type="button"
            className={`${button.button} ${button.secondary}`}
            onClick={() => goTo(previous)}
            disabled={submitting}
          >
            {t("back")}
          </button>
        ) : (
          <span />
        )}
        <button
          type="submit"
          className={`${button.button} ${button.primary}`}
          disabled={submitting}
          aria-busy={submitting || undefined}
        >
          {isLastStep ? (submitting ? t("submitting") : t("submit")) : t("next")}
        </button>
      </div>

      {Object.keys(answers).length > 0 && (
        <button type="button" className={styles.linkButton} onClick={restart} disabled={submitting}>
          {t("restart")}
        </button>
      )}
    </form>
  );
}
