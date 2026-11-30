package dev.haepari.wellenough.web;

import java.util.Map;
import org.springframework.http.HttpStatus;

/**
 * 클라이언트에 알려도 되는 오류. 응답 본문은 RFC 9457 Problem Details이고,
 * 화면은 {@code code} 값으로 어떤 안내를 보여줄지 정한다.
 */
public abstract class ApiException extends RuntimeException {

	private final HttpStatus status;

	private final String code;

	private final Map<String, Object> properties;

	protected ApiException(HttpStatus status, String code, String title) {
		this(status, code, title, Map.of());
	}

	protected ApiException(HttpStatus status, String code, String title, Map<String, Object> properties) {
		super(title);
		this.status = status;
		this.code = code;
		this.properties = Map.copyOf(properties);
	}

	public HttpStatus status() {
		return status;
	}

	public String code() {
		return code;
	}

	public Map<String, Object> properties() {
		return properties;
	}

}
