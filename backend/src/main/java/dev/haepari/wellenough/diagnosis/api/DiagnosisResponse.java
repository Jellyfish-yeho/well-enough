package dev.haepari.wellenough.diagnosis.api;

import dev.haepari.wellenough.diagnosis.ActivityAnswer;
import dev.haepari.wellenough.diagnosis.AerobicBreakdown;
import dev.haepari.wellenough.diagnosis.AerobicResult;
import dev.haepari.wellenough.diagnosis.AerobicResult.Judged;
import dev.haepari.wellenough.diagnosis.AerobicResult.NotJudgeable;
import dev.haepari.wellenough.diagnosis.Diagnosis;
import dev.haepari.wellenough.diagnosis.StrengthResult;
import dev.haepari.wellenough.diagnosis.SurveyAnswers;
import dev.haepari.wellenough.diagnosis.WhoJudge;
import java.time.Instant;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.UUID;

/** 진단 결과. 화면은 이 값을 그대로 보여주고 다시 계산하지 않는다. */
public record DiagnosisResponse(UUID id, Instant createdAt, Answers answers, Aerobic aerobic, Strength strength) {

	static DiagnosisResponse from(Diagnosis diagnosis) {
		return new DiagnosisResponse(diagnosis.id(), diagnosis.createdAt(), Answers.from(diagnosis.answers()),
				Aerobic.from(diagnosis.aerobic(), AerobicBreakdown.of(diagnosis.answers())), Strength.from(diagnosis.strength()));
	}

	private static Integer nullable(OptionalInt value) {
		return value.isPresent() ? value.getAsInt() : null;
	}

	public record Activity(int days, Integer minutesPerDay) {

		static Activity from(ActivityAnswer answer) {
			return new Activity(answer.days(), nullable(answer.minutesPerDay()));
		}

	}

	public record Answers(Activity vigorous, Activity moderate, Activity walking, Integer sittingMinutesPerDay,
			int strengthDays) {

		static Answers from(SurveyAnswers answers) {
			return new Answers(Activity.from(answers.vigorous()), Activity.from(answers.moderate()),
					Activity.from(answers.walking()), nullable(answers.sittingMinutesPerDay()), answers.strengthDays());
		}

	}

	/**
	 * @param verdict UNDER(미달), MET(충족), PLUS(충분 이상), NOT_JUDGEABLE(판정 불가)
	 * @param convertedMinutes 중간정도 강도로 환산한 주간 시간. 판정 불가이면 {@code null}
	 * @param shortfallMinutes 기준까지 부족한 시간. 판정 불가이면 {@code null}
	 * @param notJudgeableReason 판정 불가 이유. 판정했으면 {@code null}
	 * @param moderateMinutes 정리 규칙을 적용한 중간정도 활동 주간 시간. 판정 불가이면 {@code null}
	 * @param vigorousMinutes 정리 규칙을 적용한 격렬한 활동 주간 시간(환산 전). 판정 불가이면 {@code null}
	 */
	public record Aerobic(String verdict, Integer convertedMinutes, Integer shortfallMinutes,
			String notJudgeableReason, int targetMinutes, Integer moderateMinutes, Integer vigorousMinutes) {

		static Aerobic from(AerobicResult result, Optional<AerobicBreakdown> breakdown) {
			Integer moderate = breakdown.map(AerobicBreakdown::moderateMinutes).orElse(null);
			Integer vigorous = breakdown.map(AerobicBreakdown::vigorousMinutes).orElse(null);
			return switch (result) {
				case Judged judged -> new Aerobic(judged.verdict().name(), judged.convertedMinutes(),
						judged.shortfallMinutes(), null, WhoJudge.TARGET_MINUTES_PER_WEEK, moderate, vigorous);
				case NotJudgeable notJudgeable -> new Aerobic("NOT_JUDGEABLE", null, null,
						notJudgeable.reason().name(), WhoJudge.TARGET_MINUTES_PER_WEEK, null, null);
			};
		}

	}

	public record Strength(int days, boolean met, int targetDays) {

		static Strength from(StrengthResult result) {
			return new Strength(result.days(), result.met(), WhoJudge.TARGET_STRENGTH_DAYS);
		}

	}

}
