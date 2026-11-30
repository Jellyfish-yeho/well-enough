package dev.haepari.wellenough.abuse;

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

	/**
	 * 첫 진단(아직 쿠키가 없을 때)도 새로 줄 익명 ID로 센다.
	 * @throws RateLimitExceededException 같은 IP나 같은 익명 ID가 너무 많이 보냈을 때
	 */
	public void checkRateLimit(String clientIp, UUID anonymousId) {
		rateLimiter.acquire("ip:" + clientIp, properties.perIp());
		rateLimiter.acquire("anonymous-id:" + anonymousId, properties.perAnonymousId());
	}

}
