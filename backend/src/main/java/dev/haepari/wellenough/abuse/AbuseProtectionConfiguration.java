package dev.haepari.wellenough.abuse;

import java.net.http.HttpClient;
import java.time.Clock;
import java.time.Duration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

/** 익명 진단 남용 방지: 요청 횟수 제한 + 사람 확인. */
@Configuration(proxyBeanMethods = false)
class AbuseProtectionConfiguration {

	@Bean
	RateLimiter rateLimiter(RateLimitProperties properties) {
		return new RateLimiter(properties.window(), Clock.systemUTC());
	}

	@Bean
	HumanVerifier humanVerifier(TurnstileProperties properties) {
		HttpClient httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();
		JdkClientHttpRequestFactory requestFactory = new JdkClientHttpRequestFactory(httpClient);
		requestFactory.setReadTimeout(Duration.ofSeconds(5));
		return new TurnstileVerifier(RestClient.builder().requestFactory(requestFactory).build(), properties);
	}

}
