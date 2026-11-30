package dev.haepari.wellenough.web;

import java.util.List;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * API 오류를 Problem Details(RFC 9457) 형식으로 바꾼다.
 * 입력값이나 내부 정보(스택 트레이스, SQL)는 응답에 넣지 않는다.
 */
@RestControllerAdvice
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

	static final String CODE = "code";

	@ExceptionHandler
	ResponseEntity<ProblemDetail> handleApiException(ApiException exception) {
		ProblemDetail problem = ProblemDetail.forStatus(exception.status());
		problem.setTitle(exception.getMessage());
		problem.setProperty(CODE, exception.code());
		exception.properties().forEach(problem::setProperty);
		HttpHeaders headers = new HttpHeaders();
		if (exception instanceof RetryableException retryable) {
			headers.set(HttpHeaders.RETRY_AFTER, Long.toString(retryable.retryAfter().toSeconds()));
		}
		return ResponseEntity.status(exception.status()).headers(headers).body(problem);
	}

	@Override
	protected ResponseEntity<Object> handleMethodArgumentNotValid(MethodArgumentNotValidException exception,
			HttpHeaders headers, HttpStatusCode status, WebRequest request) {
		ProblemDetail problem = exception.getBody();
		problem.setProperty(CODE, "VALIDATION_FAILED");
		// 어떤 칸이 잘못됐는지만 알린다. 보낸 값은 되돌려주지 않는다.
		List<String> fields = exception.getBindingResult()
			.getFieldErrors()
			.stream()
			.map(error -> error.getField())
			.distinct()
			.sorted()
			.toList();
		problem.setProperty("fields", fields);
		return handleExceptionInternal(exception, problem, headers, status, request);
	}

	/**
	 * 잘못된 JSON, 형식이 틀린 주소 값처럼 Spring이 처리한 오류에도 code를 붙인다.
	 * Spring의 기본 detail에는 보낸 값이 들어갈 수 있어서 지운다.
	 */
	@Override
	protected ResponseEntity<Object> handleExceptionInternal(Exception exception, Object body, HttpHeaders headers,
			HttpStatusCode status, WebRequest request) {
		if (body instanceof ProblemDetail problem
				&& (problem.getProperties() == null || !problem.getProperties().containsKey(CODE))) {
			problem.setProperty(CODE, codeFor(status));
			problem.setDetail(null);
		}
		return super.handleExceptionInternal(exception, body, headers, status, request);
	}

	private static String codeFor(HttpStatusCode status) {
		return switch (status.value()) {
			case 400 -> "BAD_REQUEST";
			case 404 -> "NOT_FOUND";
			case 405 -> "METHOD_NOT_ALLOWED";
			case 406 -> "NOT_ACCEPTABLE";
			case 413 -> "PAYLOAD_TOO_LARGE";
			case 415 -> "UNSUPPORTED_MEDIA_TYPE";
			default -> status.is4xxClientError() ? "CLIENT_ERROR" : "SERVER_ERROR";
		};
	}

}
