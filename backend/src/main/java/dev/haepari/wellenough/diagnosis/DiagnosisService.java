package dev.haepari.wellenough.diagnosis;

import dev.haepari.wellenough.diagnosis.AerobicResult.NotJudgeable;
import dev.haepari.wellenough.diagnosis.CleaningResult.Cleaned;
import dev.haepari.wellenough.diagnosis.CleaningResult.NeedsReview;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;

/** 설문 응답을 정리하고 판정한 뒤 저장한다. 판정은 항상 서버에서 한다. */
@Service
public class DiagnosisService {

	private final IpaqCleaner cleaner = new IpaqCleaner();

	private final WhoJudge judge = new WhoJudge();

	private final DiagnosisRepository repository;

	public DiagnosisService(DiagnosisRepository repository) {
		this.repository = repository;
	}

	/**
	 * 저장하지 않고 판정만 한다.
	 * @param dailyTotalConfirmed 하루 합계가 960분을 넘는다는 확인 요청에 사용자가 "맞아요"라고 답했는지
	 * @throws DailyTotalReviewRequiredException 하루 합계가 960분을 넘는데 아직 확인하지 않았을 때
	 */
	public DiagnosisEvaluation evaluate(SurveyAnswers answers, boolean dailyTotalConfirmed) {
		AerobicResult aerobic = switch (cleaner.clean(answers.vigorous(), answers.moderate(), answers.walking())) {
			case Cleaned cleaned -> judge.judgeAerobic(cleaned.vigorous(), cleaned.moderate());
			case NeedsReview review when dailyTotalConfirmed ->
				new NotJudgeable(NotJudgeableReason.DAILY_TOTAL_EXCEEDED);
			case NeedsReview review -> throw new DailyTotalReviewRequiredException(review.totalMinutesPerDay());
		};
		return new DiagnosisEvaluation(answers, aerobic, judge.judgeStrength(answers.strengthDays()));
	}

	public Diagnosis save(UUID anonymousId, DiagnosisEvaluation evaluation) {
		return repository.save(anonymousId, evaluation);
	}

	/** 같은 익명 ID로 만든 진단만 찾는다. 다른 사람의 진단은 없는 것과 같다. */
	public Optional<Diagnosis> find(UUID id, UUID anonymousId) {
		return repository.findByIdAndAnonymousId(id, anonymousId);
	}

}
