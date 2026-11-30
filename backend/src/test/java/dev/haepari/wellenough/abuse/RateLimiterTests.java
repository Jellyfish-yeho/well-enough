package dev.haepari.wellenough.abuse;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

class RateLimiterTests {

	private final MutableClock clock = new MutableClock(Instant.parse("2026-11-30T00:00:00Z"));

	private final RateLimiter limiter = new RateLimiter(Duration.ofHours(1), clock);

	@Test
	void allowsUpToLimitWithinWindow() {
		limiter.acquire("key", 2);
		limiter.acquire("key", 2);

		assertThatThrownBy(() -> limiter.acquire("key", 2)).isInstanceOf(RateLimitExceededException.class);
	}

	@Test
	void countsEachKeySeparately() {
		limiter.acquire("a", 1);

		limiter.acquire("b", 1);
	}

	@Test
	void slidesWindowFromOldestRequest() {
		limiter.acquire("key", 2);
		clock.advance(Duration.ofMinutes(40));
		limiter.acquire("key", 2);

		clock.advance(Duration.ofMinutes(15));
		RateLimitExceededException exception = catchThrowableOfType(RateLimitExceededException.class,
				() -> limiter.acquire("key", 2));
		assertThat(exception.retryAfter()).isEqualTo(Duration.ofMinutes(5));

		clock.advance(Duration.ofMinutes(5));
		limiter.acquire("key", 2);
	}

	@Test
	void rejectedRequestsDoNotCount() {
		limiter.acquire("key", 1);
		for (int i = 0; i < 3; i++) {
			assertThatThrownBy(() -> limiter.acquire("key", 1)).isInstanceOf(RateLimitExceededException.class);
		}

		clock.advance(Duration.ofHours(1));
		limiter.acquire("key", 1);
	}

	@Test
	void forgetsExpiredKeysWhenManyAreTracked() {
		for (int i = 0; i <= 10_000; i++) {
			limiter.acquire("old-" + i, 1);
		}
		clock.advance(Duration.ofHours(2));

		limiter.acquire("new", 1);

		assertThat(limiter.trackedKeys()).isEqualTo(1);
	}

	@Test
	void neverAllowsMoreThanLimitWhileForgettingOldKeys() throws Exception {
		for (int i = 0; i <= 10_000; i++) {
			limiter.acquire("old-" + i, 1);
		}
		clock.advance(Duration.ofHours(2));
		AtomicInteger allowed = new AtomicInteger();
		try (ExecutorService executor = Executors.newFixedThreadPool(8)) {
			for (int i = 0; i < 2_000; i++) {
				int n = i;
				executor.submit(() -> {
					try {
						limiter.acquire(n % 2 == 0 ? "hot" : "other-" + n, 50);
						if (n % 2 == 0) {
							allowed.incrementAndGet();
						}
					}
					catch (RateLimitExceededException ignored) {
						// 기대한 거절
					}
				});
			}
		}

		assertThat(allowed).hasValue(50);
	}

	@Test
	void purgesAgainAfterInterval() {
		for (int i = 0; i <= 10_000; i++) {
			limiter.acquire("old-" + i, 1);
		}
		clock.advance(Duration.ofHours(2));
		limiter.acquire("a", 1);
		assertThat(limiter.trackedKeys()).isEqualTo(1);

		for (int i = 0; i <= 10_000; i++) {
			limiter.acquire("again-" + i, 1);
		}
		clock.advance(Duration.ofHours(2));
		limiter.acquire("b", 1);
		assertThat(limiter.trackedKeys()).isEqualTo(1);
	}

	@Test
	void retryAfterIsAtLeastOneSecond() {
		assertThat(new RateLimitExceededException(Duration.ofMillis(10)).retryAfter()).isEqualTo(Duration.ofSeconds(1));
		assertThat(new RateLimitExceededException(Duration.ofMillis(1500)).retryAfter())
			.isEqualTo(Duration.ofSeconds(2));
	}

	private static final class MutableClock extends Clock {

		private Instant now;

		MutableClock(Instant now) {
			this.now = now;
		}

		void advance(Duration duration) {
			now = now.plus(duration);
		}

		@Override
		public Instant instant() {
			return now;
		}

		@Override
		public ZoneOffset getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(java.time.ZoneId zone) {
			return this;
		}

	}

}
