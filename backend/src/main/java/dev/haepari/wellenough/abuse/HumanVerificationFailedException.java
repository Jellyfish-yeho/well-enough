package dev.haepari.wellenough.abuse;

import dev.haepari.wellenough.web.ApiException;
import org.springframework.http.HttpStatus;

public class HumanVerificationFailedException extends ApiException {

	public HumanVerificationFailedException() {
		super(HttpStatus.FORBIDDEN, "HUMAN_VERIFICATION_FAILED", "Human verification failed");
	}

}
