package dev.haepari.wellenough.diagnosis;

import dev.haepari.wellenough.diagnosis.CleaningResult.Cleaned;
import java.util.Optional;

/**
 * 환산 시간의 내역. 정리 규칙을 적용한 주간 시간(분)이다.
 * 결과 화면의 "중간정도 50분 + 격렬한 30분 × 2"를 보여주는 데 쓴다.
 */
public record AerobicBreakdown(int moderateMinutes, int vigorousMinutes) {

	private static final IpaqCleaner CLEANER = new IpaqCleaner();

	/** 판정할 수 없는 응답이면 비어 있다. */
	public static Optional<AerobicBreakdown> of(SurveyAnswers answers) {
		if (CLEANER.clean(answers.vigorous(), answers.moderate(), answers.walking()) instanceof Cleaned cleaned
				&& cleaned.moderate().canBeJudged() && cleaned.vigorous().canBeJudged()) {
			return Optional.of(new AerobicBreakdown(cleaned.moderate().weeklyMinutes(),
					cleaned.vigorous().weeklyMinutes()));
		}
		return Optional.empty();
	}

}
