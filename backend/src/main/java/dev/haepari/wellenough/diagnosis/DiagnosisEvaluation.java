package dev.haepari.wellenough.diagnosis;

/** 저장하기 전의 판정 결과. */
public record DiagnosisEvaluation(SurveyAnswers answers, AerobicResult aerobic, StrengthResult strength) {
}
