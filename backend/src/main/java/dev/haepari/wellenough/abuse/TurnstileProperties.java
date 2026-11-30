package dev.haepari.wellenough.abuse;

import jakarta.validation.constraints.NotBlank;
import java.net.URI;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * Cloudflare Turnstile 설정. 비밀 키가 없으면 백엔드가 시작하지 않는다.
 *
 * @param secretKey 위젯의 비밀 키. 로컬은 Cloudflare 테스트 키, 운영은 배포 환경변수로 넣는다
 * @param verifyUrl 토큰 검증 주소
 * @see <a href="https://developers.cloudflare.com/turnstile/get-started/server-side-validation/">Turnstile 서버 검증</a>
 */
@Validated
@ConfigurationProperties("app.turnstile")
public record TurnstileProperties(@NotBlank String secretKey,
		@DefaultValue("https://challenges.cloudflare.com/turnstile/v0/siteverify") URI verifyUrl) {

	@Override
	public String toString() {
		return "TurnstileProperties[secretKey=***, verifyUrl=" + verifyUrl + "]";
	}

}
