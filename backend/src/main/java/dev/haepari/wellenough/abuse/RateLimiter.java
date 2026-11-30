package dev.haepari.wellenough.abuse;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 최근 {@code window} 동안의 요청 시각을 기억해 횟수를 센다(슬라이딩 윈도).
 * 서버 메모리에만 두므로 서버가 다시 시작하면 초기화된다. 서버가 1대인 MVP에 맞춘 방식이다.
 */
public class RateLimiter {

	/** 기억하는 키가 이 수를 넘으면 오래된 기록을 지운다. 메모리가 끝없이 늘지 않게 한다. */
	private static final int PURGE_THRESHOLD = 10_000;

	private final Map<String, Deque<Instant>> hits = new ConcurrentHashMap<>();

	private final Duration window;

	private final Clock clock;

	public RateLimiter(Duration window, Clock clock) {
		this.window = window;
		this.clock = clock;
	}

	/**
	 * 요청 1회를 기록한다.
	 * @throws RateLimitExceededException {@code window} 안에 이미 {@code limit}회를 채웠을 때
	 */
	public void acquire(String key, int limit) {
		Instant now = clock.instant();
		Instant windowStart = now.minus(window);
		Deque<Instant> timestamps = hits.computeIfAbsent(key, ignored -> new ArrayDeque<>());
		synchronized (timestamps) {
			removeExpired(timestamps, windowStart);
			if (timestamps.size() >= limit) {
				Duration retryAfter = Duration.between(now, timestamps.peekFirst().plus(window));
				throw new RateLimitExceededException(retryAfter);
			}
			timestamps.addLast(now);
		}
		if (hits.size() > PURGE_THRESHOLD) {
			purge(windowStart);
		}
	}

	int trackedKeys() {
		return hits.size();
	}

	private void purge(Instant windowStart) {
		hits.values().removeIf(timestamps -> {
			synchronized (timestamps) {
				removeExpired(timestamps, windowStart);
				return timestamps.isEmpty();
			}
		});
	}

	private static void removeExpired(Deque<Instant> timestamps, Instant windowStart) {
		while (!timestamps.isEmpty() && !timestamps.peekFirst().isAfter(windowStart)) {
			timestamps.pollFirst();
		}
	}

}
