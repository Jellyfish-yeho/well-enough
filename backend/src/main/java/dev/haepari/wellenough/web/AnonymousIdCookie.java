package dev.haepari.wellenough.web;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.time.Duration;
import java.util.Arrays;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Component;

/**
 * 브라우저 익명 ID(번호표). 로그인하지 않은 진단을 통계에서 1명으로 세는 데 쓴다.
 * 이름·이메일 같은 정보는 담지 않는 무작위 값이다.
 * JavaScript가 읽지 못하게(HttpOnly) 하고, 다른 사이트에서 보낸 요청에는 실리지 않게(SameSite=Lax) 한다.
 */
@Component
public class AnonymousIdCookie {

	public static final String NAME = "we_aid";

	/** 브라우저가 허용하는 최대 보관 기간(400일)에 맞춘다. 진단할 때마다 다시 늘어난다. */
	static final Duration MAX_AGE = Duration.ofDays(400);

	private final boolean secure;

	public AnonymousIdCookie(AnonymousIdProperties properties) {
		this.secure = properties.secureCookie();
	}

	public Optional<UUID> resolve(HttpServletRequest request) {
		Cookie[] cookies = request.getCookies();
		if (cookies == null) {
			return Optional.empty();
		}
		return Arrays.stream(cookies)
			.filter(cookie -> NAME.equals(cookie.getName()))
			.findFirst()
			.flatMap(cookie -> parse(cookie.getValue()));
	}

	public void write(HttpServletResponse response, UUID anonymousId) {
		ResponseCookie cookie = ResponseCookie.from(NAME, anonymousId.toString())
			.httpOnly(true)
			.secure(secure)
			.sameSite("Lax")
			.path("/")
			.maxAge(MAX_AGE)
			.build();
		response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
	}

	private static Optional<UUID> parse(String value) {
		try {
			UUID uuid = UUID.fromString(value);
			// UUID.fromString은 짧은 형식도 받아 준다. 정확히 같은 문자열일 때만 인정한다.
			return uuid.toString().equals(value) ? Optional.of(uuid) : Optional.empty();
		}
		catch (IllegalArgumentException exception) {
			return Optional.empty();
		}
	}

}
