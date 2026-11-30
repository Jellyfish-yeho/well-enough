package dev.haepari.wellenough.diagnosis;

import java.util.Objects;
import java.util.OptionalInt;

/**
 * 설문 8문항의 응답. 시간이 비어 있으면 "모르겠다"를 뜻한다.
 *
 * @param sittingMinutesPerDay 7번 문항, 주중 하루 앉아 있던 시간(분)
 * @param strengthDays 8번 문항, 근력운동 일수
 */
public record SurveyAnswers(ActivityAnswer vigorous, ActivityAnswer moderate, ActivityAnswer walking,
		OptionalInt sittingMinutesPerDay, int strengthDays) {

	private static final int MAX_MINUTES_PER_DAY = 24 * 60;

	private static final int MAX_DAYS = 7;

	public SurveyAnswers {
		Objects.requireNonNull(vigorous, "vigorous");
		Objects.requireNonNull(moderate, "moderate");
		Objects.requireNonNull(walking, "walking");
		Objects.requireNonNull(sittingMinutesPerDay, "sittingMinutesPerDay");
		sittingMinutesPerDay.ifPresent(minutes -> {
			if (minutes < 0 || minutes > MAX_MINUTES_PER_DAY) {
				throw new IllegalArgumentException("sittingMinutesPerDay must be between 0 and 1440: " + minutes);
			}
		});
		if (strengthDays < 0 || strengthDays > MAX_DAYS) {
			throw new IllegalArgumentException("strengthDays must be between 0 and 7: " + strengthDays);
		}
	}

}
