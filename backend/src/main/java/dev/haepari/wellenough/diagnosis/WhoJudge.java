package dev.haepari.wellenough.diagnosis;

import dev.haepari.wellenough.diagnosis.AerobicResult.Judged;
import dev.haepari.wellenough.diagnosis.AerobicResult.NotJudgeable;

/**
 * WHO 2020 신체활동 가이드라인의 성인(18–64세) 권장량으로 판정한다.
 * 걷기와 앉아 있던 시간은 판정에 쓰지 않는다.
 *
 * @see <a href="https://www.ncbi.nlm.nih.gov/books/NBK566048/">WHO 2020 가이드라인</a>
 */
public class WhoJudge {

	/** 유산소 권장량 하한(중간정도 강도 기준, 주당 분). */
	public static final int TARGET_MINUTES_PER_WEEK = 150;

	/** 근력운동 권장 일수(주당). */
	public static final int TARGET_STRENGTH_DAYS = 2;

	private static final int MAX_RECOMMENDED_MINUTES_PER_WEEK = 300;

	private static final int VIGOROUS_WEIGHT = 2;

	private static final int DAYS_PER_WEEK = 7;

	public AerobicResult judgeAerobic(CleanedActivity vigorous, CleanedActivity moderate) {
		if (!vigorous.canBeJudged() || !moderate.canBeJudged()) {
			return new NotJudgeable(NotJudgeableReason.UNKNOWN_TIME);
		}
		int converted = weeklyMinutes(moderate) + weeklyMinutes(vigorous) * VIGOROUS_WEIGHT;
		return new Judged(converted, verdict(converted), shortfallMinutes(converted));
	}

	public StrengthResult judgeStrength(int days) {
		if (days < 0 || days > DAYS_PER_WEEK) {
			throw new IllegalArgumentException("days must be between 0 and 7: " + days);
		}
		return new StrengthResult(days, days >= TARGET_STRENGTH_DAYS);
	}

	/** 기준까지 부족한 시간(분). 기준을 채웠으면 0. */
	public static int shortfallMinutes(int convertedMinutes) {
		return Math.max(0, TARGET_MINUTES_PER_WEEK - convertedMinutes);
	}

	private static int weeklyMinutes(CleanedActivity activity) {
		return activity.days() * activity.minutesPerDay().getAsInt();
	}

	private static AerobicVerdict verdict(int convertedMinutes) {
		if (convertedMinutes < TARGET_MINUTES_PER_WEEK) {
			return AerobicVerdict.UNDER;
		}
		if (convertedMinutes <= MAX_RECOMMENDED_MINUTES_PER_WEEK) {
			return AerobicVerdict.MET;
		}
		return AerobicVerdict.PLUS;
	}

}
