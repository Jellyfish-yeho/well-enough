package dev.haepari.wellenough.diagnosis;

import java.util.OptionalInt;

/**
 * 정리 규칙을 적용한 활동. 시간이 비어 있으면 이 활동은 판정할 수 없다.
 */
public record CleanedActivity(int days, OptionalInt minutesPerDay) {

	static CleanedActivity of(int days, int minutesPerDay) {
		return new CleanedActivity(days, OptionalInt.of(minutesPerDay));
	}

	static CleanedActivity zero() {
		return of(0, 0);
	}

	static CleanedActivity unknown(int days) {
		return new CleanedActivity(days, OptionalInt.empty());
	}

	public boolean canBeJudged() {
		return minutesPerDay.isPresent();
	}

	/**
	 * 주간 시간(분) = 일수 × 하루 시간.
	 * @throws java.util.NoSuchElementException 시간을 모를 때. 먼저 {@link #canBeJudged()}로 확인한다
	 */
	public int weeklyMinutes() {
		return days * minutesPerDay.getAsInt();
	}

}
