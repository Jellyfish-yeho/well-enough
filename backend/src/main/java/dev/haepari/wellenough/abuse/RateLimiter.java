package dev.haepari.wellenough.abuse;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicReference;

/**
 * 최근 {@code window} 동안의 요청 시각을 기억해 횟수를 센다(슬라이딩 윈도).
 * 서버 메모리에만 두므로 서버가 다시 시작하면 초기화된다. 서버가 1대인 MVP에 맞춘 방식이다.
 *
 * <p>같은 키의 기록은 {@link ConcurrentHashMap#compute}로만 바꾼다. compute는 키 하나를 잠그고 실행되므로,
 * 기록 추가와 오래된 기록 정리가 동시에 일어나도 기록이 사라지지 않는다.
 */
public class RateLimiter {

	/** 기억하는 키가 이 수를 넘으면 오래된 기록을 지운다. 메모리가 끝없이 늘지 않게 한다. */
	private static final int PURGE_THRESHOLD = 10_000;

	private static final Duration PURGE_INTERVAL = Duration.ofMinutes(1);

	private final ConcurrentHashMap<String, Deque<Instant>> hits = new ConcurrentHashMap<>();

	private final AtomicReference<Instant> lastPurge = new AtomicReference<>();

	private final Duration window;

	private final Clock clock;

	public RateLimiter(Duration window, Clock clock) {
		this.window = window;
		this.clock = clock;
	}

	/**
	 * 요청 1회를 기록한다. 거절한 요청은 기록하지 않는다.
	 * @throws RateLimitExceededException {@code window} 안에 이미 {@code limit}회를 채웠을 때
	 */
	public void acquire(String key, int limit) {
		Instant now = clock.instant();
		Instant windowStart = now.minus(window);
		AtomicReference<Duration> retryAfter = new AtomicReference<>();
		hits.compute(key, (ignored, existing) -> {
			Deque<Instant> timestamps = existing != null ? existing : new ArrayDeque<>();
			removeExpired(timestamps, windowStart);
			if (timestamps.size() >= limit) {
				retryAfter.set(Duration.between(now, timestamps.peekFirst().plus(window)));
			}
			else {
				timestamps.addLast(now);
			}
			return timestamps.isEmpty() ? null : timestamps;
		});
		if (retryAfter.get() != null) {
			throw new RateLimitExceededException(retryAfter.get());
		}
		if (hits.size() > PURGE_THRESHOLD && claimPurge(now)) {
			purge(windowStart);
		}
	}

	/** 전체 정리는 비용이 크므로 1분에 한 번, 한 스레드만 한다. */
	private boolean claimPurge(Instant now) {
		Instant last = lastPurge.get();
		return (last == null || !now.isBefore(last.plus(PURGE_INTERVAL))) && lastPurge.compareAndSet(last, now);
	}

	int trackedKeys() {
		return hits.size();
	}

	private void purge(Instant windowStart) {
		for (String key : hits.keySet()) {
			hits.computeIfPresent(key, (ignored, timestamps) -> {
				removeExpired(timestamps, windowStart);
				return timestamps.isEmpty() ? null : timestamps;
			});
		}
	}

	private static void removeExpired(Deque<Instant> timestamps, Instant windowStart) {
		while (!timestamps.isEmpty() && !timestamps.peekFirst().isAfter(windowStart)) {
			timestamps.pollFirst();
		}
	}

}
