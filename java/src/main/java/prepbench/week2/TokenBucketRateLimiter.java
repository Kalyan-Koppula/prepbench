package prepbench.week2;

import java.util.function.LongSupplier;

/**
 * A thread-safe token bucket. The bucket starts full with {@code capacity} tokens and refills continuously
 * at {@code refillPerSecond}, never exceeding capacity. {@code tryAcquire(n)} takes {@code n} tokens if
 * they are available and returns immediately either way (no blocking, no queueing).
 * <p>
 * Constraints: time comes from the injected {@code nanoTime} supplier so tests can move the clock by
 * hand; never call {@code System.nanoTime()} directly except in the convenience constructor. Keep
 * fractional tokens (a double) and compute refill as {@code elapsedNanos * refillPerSecond / 1e9} (multiply
 * first) so that four 250 ms steps at 1 token/s yield exactly one token. A clock that moves backwards adds
 * nothing. {@code permits} must be in 1..capacity, otherwise
 * {@link IllegalArgumentException}. Under contention the number of successful acquires must be exact.
 * <p>
 * Interview angle: token bucket vs leaky bucket vs sliding window, why refill-on-read beats a scheduler
 * thread, and how to make time-dependent code testable.
 */
public final class TokenBucketRateLimiter {

    private final int capacity;
    private final double refillPerSecond;
    private final LongSupplier nanoTime;
    private double tokens;
    private long lastRefillNanos;

    public TokenBucketRateLimiter(int capacity, double refillPerSecond, LongSupplier nanoTime) {
        // TODO validate (capacity >= 1, refillPerSecond > 0), start full
        this.capacity = capacity;
        this.refillPerSecond = refillPerSecond;
        this.nanoTime = nanoTime;
    }

    public TokenBucketRateLimiter(int capacity, double refillPerSecond) {
        this(capacity, refillPerSecond, System::nanoTime);
    }

    public boolean tryAcquire() {
        return tryAcquire(1);
    }

    public boolean tryAcquire(int permits) {
        // TODO refill based on elapsed time, then take if enough
        throw new UnsupportedOperationException("TODO");
    }

    /** Whole tokens available right now (after refilling). */
    public int availableTokens() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public int capacity() {
        return capacity;
    }
}
