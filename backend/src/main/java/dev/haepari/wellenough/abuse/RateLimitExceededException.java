package dev.haepari.wellenough.abuse;

import dev.haepari.wellenough.web.ApiException;
import dev.haepari.wellenough.web.RetryableException;
import java.time.Duration;
import org.springframework.http.HttpStatus;

public class RateLimitExceededException extends ApiException implements RetryableException {

	private final Duration retryAfter;

	public RateLimitExceededException(Duration retryAfter) {
		super(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", "Too many diagnoses");
		// 1초 미만은 올려서 최소 1초를 알린다.
		long seconds = Math.max(1, retryAfter.plusMillis(999).toSeconds());
		this.retryAfter = Duration.ofSeconds(seconds);
	}

	@Override
	public Duration retryAfter() {
		return retryAfter;
	}

}
