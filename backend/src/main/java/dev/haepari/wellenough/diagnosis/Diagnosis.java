package dev.haepari.wellenough.diagnosis;

import java.time.Instant;
import java.util.UUID;

/** 저장된 진단 1건. */
public record Diagnosis(UUID id, Instant createdAt, SurveyAnswers answers, AerobicResult aerobic,
		StrengthResult strength) {
}
