package dev.haepari.wellenough.abuse;

import jakarta.validation.constraints.Positive;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * 진단 제출 횟수 제한.
 *
 * @param perAnonymousId 같은 익명 ID가 {@code window} 동안 낼 수 있는 진단 수
 * @param perIp 같은 IP가 {@code window} 동안 낼 수 있는 진단 수. 회사·학교처럼 IP를 나눠 쓰는 경우를 생각해 넉넉하게 둔다
 * @param window 횟수를 세는 기간
 */
@Validated
@ConfigurationProperties("app.rate-limit")
public record RateLimitProperties(@DefaultValue("10") @Positive int perAnonymousId,
		@DefaultValue("30") @Positive int perIp, @DefaultValue("1h") Duration window) {
}
