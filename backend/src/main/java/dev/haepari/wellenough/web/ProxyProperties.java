package dev.haepari.wellenough.web;

import jakarta.validation.constraints.NotBlank;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * 프론트(Next.js)의 /api 프록시만 백엔드 API를 부를 수 있게 하는 비밀값.
 * 값이 없으면 백엔드가 시작하지 않는다.
 *
 * @param secret 프록시가 {@code X-Proxy-Secret} 헤더로 보내는 값
 */
@Validated
@ConfigurationProperties("app.proxy")
public record ProxyProperties(@NotBlank String secret) {

	@Override
	public String toString() {
		return "ProxyProperties[secret=***]";
	}

}
