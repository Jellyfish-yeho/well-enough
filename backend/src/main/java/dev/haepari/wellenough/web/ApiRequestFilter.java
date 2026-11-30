package dev.haepari.wellenough.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.regex.Pattern;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * /api 요청의 입구.
 * <ul>
 * <li>프론트 프록시가 보낸 비밀값이 맞을 때만 통과시킨다. 백엔드 주소를 직접 부르는 요청은 거절한다.</li>
 * <li>비밀값이 맞을 때만 프록시가 알려준 사용자 IP({@code X-Client-IP})를 믿는다.</li>
 * <li>응답을 캐시하지 않게 한다.</li>
 * </ul>
 */
@Component
public class ApiRequestFilter extends OncePerRequestFilter {

	public static final String SECRET_HEADER = "X-Proxy-Secret";

	public static final String CLIENT_IP_HEADER = "X-Client-IP";

	private static final String CLIENT_IP_ATTRIBUTE = ApiRequestFilter.class.getName() + ".clientIp";

	private static final Pattern IP_ADDRESS = Pattern.compile("[0-9A-Fa-f:.]{2,45}");

	private static final String FORBIDDEN_BODY = """
			{"type":"about:blank","title":"Forbidden","status":403,"code":"FORBIDDEN"}""";

	private final byte[] secret;

	public ApiRequestFilter(ProxyProperties properties) {
		this.secret = properties.secret().getBytes(StandardCharsets.UTF_8);
	}

	/** 요청한 사용자의 IP. 요청 횟수 제한에만 쓰고 저장하지 않는다. */
	public static String clientIp(HttpServletRequest request) {
		Object ip = request.getAttribute(CLIENT_IP_ATTRIBUTE);
		return ip != null ? ip.toString() : request.getRemoteAddr();
	}

	@Override
	protected boolean shouldNotFilter(HttpServletRequest request) {
		return !request.getRequestURI().startsWith("/api/");
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		response.setHeader(HttpHeaders.CACHE_CONTROL, "no-store");
		response.setHeader("X-Content-Type-Options", "nosniff");
		if (!secretMatches(request.getHeader(SECRET_HEADER))) {
			response.setStatus(HttpStatus.FORBIDDEN.value());
			response.setContentType("application/problem+json");
			response.getWriter().write(FORBIDDEN_BODY);
			return;
		}
		request.setAttribute(CLIENT_IP_ATTRIBUTE, forwardedClientIp(request));
		chain.doFilter(request, response);
	}

	private boolean secretMatches(String header) {
		if (header == null) {
			return false;
		}
		// 걸린 시간으로 비밀값을 추측하지 못하게 항상 같은 방식으로 비교한다.
		return MessageDigest.isEqual(secret, header.getBytes(StandardCharsets.UTF_8));
	}

	private static String forwardedClientIp(HttpServletRequest request) {
		String header = request.getHeader(CLIENT_IP_HEADER);
		if (header != null && IP_ADDRESS.matcher(header.strip()).matches()) {
			return header.strip();
		}
		return request.getRemoteAddr();
	}

}
