package dev.haepari.wellenough.abuse;

import dev.haepari.wellenough.web.ApiException;
import dev.haepari.wellenough.web.RetryableException;
import java.time.Duration;
import org.springframework.http.HttpStatus;

/** 확인 서비스에 연결하지 못했다. 확인 없이 저장하지 않는다. */
public class HumanVerificationUnavailableException extends ApiException implements RetryableException {

	public HumanVerificationUnavailableException(Throwable cause) {
		super(HttpStatus.SERVICE_UNAVAILABLE, "HUMAN_VERIFICATION_UNAVAILABLE", "Human verification unavailable");
		initCause(cause);
	}

	@Override
	public Duration retryAfter() {
		return Duration.ofSeconds(5);
	}

}
