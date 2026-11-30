package dev.haepari.wellenough.web;

import java.time.Duration;

/** 잠시 뒤 다시 시도할 수 있는 오류. 응답에 Retry-After 헤더를 붙인다. */
public interface RetryableException {

	Duration retryAfter();

}
