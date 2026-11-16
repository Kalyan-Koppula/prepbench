package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicLong;
import org.junit.jupiter.api.Test;

class TokenBucketRateLimiterTest {

    private static final long MS = 1_000_000L;

    private final AtomicLong clock = new AtomicLong(1_000_000_000L);

    private TokenBucketRateLimiter limiter(int capacity, double perSecond) {
        return new TokenBucketRateLimiter(capacity, perSecond, clock::get);
    }

    private void advanceMillis(long ms) {
        clock.addAndGet(ms * MS);
    }

    @Test
    void startsFullAndAllowsABurstUpToCapacity() {
        TokenBucketRateLimiter l = limiter(3, 1);
        assertEquals(3, l.availableTokens());
        assertTrue(l.tryAcquire());
        assertTrue(l.tryAcquire());
        assertTrue(l.tryAcquire());
        assertFalse(l.tryAcquire(), "bucket is empty");
        assertEquals(0, l.availableTokens());
    }

    @Test
    void refillsAtTheConfiguredRate() {
        TokenBucketRateLimiter l = limiter(5, 2); // 2 tokens per second
        for (int i = 0; i < 5; i++) assertTrue(l.tryAcquire());
        assertFalse(l.tryAcquire());
        advanceMillis(250);
        assertFalse(l.tryAcquire(), "half a token is not a token");
        advanceMillis(250);
        assertTrue(l.tryAcquire(), "exactly one token after 500 ms at 2/s");
        assertFalse(l.tryAcquire());
        advanceMillis(1_000);
        assertEquals(2, l.availableTokens());
    }

    @Test
    void fractionalTokensAccumulateWithoutLoss() {
        TokenBucketRateLimiter l = limiter(1, 1);
        assertTrue(l.tryAcquire());
        for (int i = 0; i < 4; i++) {
            assertFalse(l.tryAcquire(), "step " + i);
            advanceMillis(250);
        }
        assertTrue(l.tryAcquire(), "4 x 250 ms at 1/s is one whole token");
    }

    @Test
    void neverExceedsCapacityAfterIdling() {
        TokenBucketRateLimiter l = limiter(2, 100);
        advanceMillis(60_000);
        assertEquals(2, l.availableTokens());
        assertTrue(l.tryAcquire(2));
        assertFalse(l.tryAcquire());
    }

    @Test
    void multiPermitAcquireIsAllOrNothing() {
        TokenBucketRateLimiter l = limiter(5, 1);
        assertTrue(l.tryAcquire(3));
        assertEquals(2, l.availableTokens());
        assertFalse(l.tryAcquire(3), "only 2 left: must not take a partial amount");
        assertEquals(2, l.availableTokens());
        assertTrue(l.tryAcquire(2));
        assertThrows(IllegalArgumentException.class, () -> l.tryAcquire(6), "more than capacity can never succeed");
        assertThrows(IllegalArgumentException.class, () -> l.tryAcquire(0));
        assertThrows(IllegalArgumentException.class, () -> l.tryAcquire(-1));
    }

    @Test
    void aClockThatMovesBackwardsAddsNothing() {
        TokenBucketRateLimiter l = limiter(1, 1);
        assertTrue(l.tryAcquire());
        clock.addAndGet(-5_000 * MS);
        assertEquals(0, l.availableTokens());
        assertFalse(l.tryAcquire());
        advanceMillis(5_000);
        assertEquals(0, l.availableTokens(), "coming back to where we were is not elapsed time");
        advanceMillis(1_000);
        assertTrue(l.tryAcquire());
    }

    @Test
    void constructorValidation() {
        assertThrows(IllegalArgumentException.class, () -> limiter(0, 1));
        assertThrows(IllegalArgumentException.class, () -> limiter(1, 0));
        assertThrows(IllegalArgumentException.class, () -> limiter(1, -1));
        assertThrows(NullPointerException.class, () -> new TokenBucketRateLimiter(1, 1, null));
        assertEquals(7, new TokenBucketRateLimiter(7, 1).capacity(), "real-clock constructor works");
    }

    @Test
    void realClockConstructorStartsFull() {
        TokenBucketRateLimiter l = new TokenBucketRateLimiter(2, 0.001);
        assertTrue(l.tryAcquire());
        assertTrue(l.tryAcquire());
        assertFalse(l.tryAcquire(), "0.001 tokens/s cannot refill within this test");
    }

    @Test
    void exactlyCapacitySucceedsUnderContention() {
        // The clock is frozen, so there is no refill: of 16 x 1000 attempts exactly `capacity` may win.
        int capacity = 100;
        TokenBucketRateLimiter l = limiter(capacity, 1);
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            ExecutorService pool = Executors.newFixedThreadPool(16);
            try {
                CountDownLatch start = new CountDownLatch(1);
                List<Future<Integer>> results = new ArrayList<>();
                for (int t = 0; t < 16; t++) {
                    results.add(pool.submit(() -> {
                        start.await();
                        int wins = 0;
                        for (int i = 0; i < 1_000; i++) if (l.tryAcquire()) wins++;
                        return wins;
                    }));
                }
                start.countDown();
                int total = 0;
                for (Future<Integer> r : results) total += r.get();
                assertEquals(capacity, total);
                assertEquals(0, l.availableTokens());
            } finally {
                pool.shutdownNow();
            }
        });
    }
}
