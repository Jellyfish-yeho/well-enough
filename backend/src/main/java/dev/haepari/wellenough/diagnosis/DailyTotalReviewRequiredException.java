package dev.haepari.wellenough.diagnosis;

import dev.haepari.wellenough.web.ApiException;
import java.util.Map;
import org.springframework.http.HttpStatus;

/** 하루 활동 합계가 960분을 넘어 사용자에게 입력값 확인을 요청해야 한다 (IPAQ 지침 7.2). */
public class DailyTotalReviewRequiredException extends ApiException {

	public DailyTotalReviewRequiredException(int totalMinutesPerDay) {
		super(HttpStatus.UNPROCESSABLE_CONTENT, "DAILY_TOTAL_REVIEW", "Daily activity total needs review",
				Map.of("totalMinutesPerDay", totalMinutesPerDay));
	}

}
