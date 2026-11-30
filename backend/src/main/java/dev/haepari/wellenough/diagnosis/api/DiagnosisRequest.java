package dev.haepari.wellenough.diagnosis.api;

import dev.haepari.wellenough.diagnosis.ActivityAnswer;
import dev.haepari.wellenough.diagnosis.SurveyAnswers;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.OptionalInt;

/**
 * 진단 제출 요청. 시간({@code minutesPerDay})이 {@code null}이면 "모르겠다"를 뜻한다.
 *
 * @param sittingMinutesPerDay 7번 문항. {@code null}이면 "모르겠다"
 * @param dailyTotalConfirmed 하루 합계 960분 초과 확인 요청에 "맞아요"라고 답했는지
 * @param turnstileToken Cloudflare Turnstile 위젯이 준 토큰
 */
public record DiagnosisRequest(@NotNull @Valid Activity vigorous, @NotNull @Valid Activity moderate,
		@NotNull @Valid Activity walking, @Min(0) @Max(1440) Integer sittingMinutesPerDay,
		@NotNull @Min(0) @Max(7) Integer strengthDays, Boolean dailyTotalConfirmed,
		@NotBlank @Size(max = 2048) String turnstileToken) {

	/** 생략하면 확인하지 않은 것으로 본다. */
	boolean confirmsDailyTotal() {
		return Boolean.TRUE.equals(dailyTotalConfirmed);
	}

	SurveyAnswers toAnswers() {
		return new SurveyAnswers(vigorous.toAnswer(), moderate.toAnswer(), walking.toAnswer(),
				optional(sittingMinutesPerDay), strengthDays);
	}

	private static OptionalInt optional(Integer value) {
		return value == null ? OptionalInt.empty() : OptionalInt.of(value);
	}

	/**
	 * 활동 하나의 응답. 일수가 0이면 시간 문항을 건너뛰므로 시간을 보내면 안 된다.
	 */
	public record Activity(@NotNull @Min(0) @Max(7) Integer days, @Min(0) @Max(1440) Integer minutesPerDay) {

		@AssertTrue(message = "minutesPerDay must be empty when days is 0")
		boolean isMinutesOnlyWhenActive() {
			return days == null || days > 0 || minutesPerDay == null;
		}

		ActivityAnswer toAnswer() {
			return new ActivityAnswer(days, optional(minutesPerDay));
		}

	}

}
