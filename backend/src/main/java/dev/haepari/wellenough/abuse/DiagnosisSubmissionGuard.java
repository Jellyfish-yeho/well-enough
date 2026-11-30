package dev.haepari.wellenough.abuse;

import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** 진단 제출 전에 요청 횟수를 확인한다. IP는 여기서만 쓰고 저장하지 않는다. */
@Component
public class DiagnosisSubmissionGuard {

	private final RateLimiter rateLimiter;

	private final RateLimitProperties properties;

	public DiagnosisSubmissionGuard(RateLimiter rateLimiter, RateLimitProperties properties) {
		this.rateLimiter = rateLimiter;
		this.properties = properties;
	}

	/** @throws RateLimitExceededException 같은 IP나 같은 익명 ID가 너무 많이 보냈을 때 */
	public void checkRateLimit(String clientIp, Optional<UUID> anonymousId) {
		rateLimiter.acquire("ip:" + clientIp, properties.perIp());
		anonymousId.ifPresent(id -> rateLimiter.acquire("anonymous-id:" + id, properties.perAnonymousId()));
	}

}
