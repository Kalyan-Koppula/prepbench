package prepbench.week2;

import java.util.Objects;
import java.util.function.LongSupplier;

/**
 * A thread-safe token bucket with an injectable clock.
 */
public final class TokenBucketRateLimiter {

    private final int capacity;
    private final double refillPerSecond;
    private final LongSupplier nanoTime;
    private double tokens;
    private long lastRefillNanos;

    public TokenBucketRateLimiter(int capacity, double refillPerSecond, LongSupplier nanoTime) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be >= 1");
        if (!(refillPerSecond > 0)) throw new IllegalArgumentException("refillPerSecond must be > 0");
        this.capacity = capacity;
        this.refillPerSecond = refillPerSecond;
        this.nanoTime = Objects.requireNonNull(nanoTime);
        this.tokens = capacity;
        this.lastRefillNanos = nanoTime.getAsLong();
    }

    public TokenBucketRateLimiter(int capacity, double refillPerSecond) {
        this(capacity, refillPerSecond, System::nanoTime);
    }

    public boolean tryAcquire() {
        return tryAcquire(1);
    }

    public synchronized boolean tryAcquire(int permits) {
        if (permits < 1 || permits > capacity) throw new IllegalArgumentException("permits must be in 1.." + capacity);
        refill();
        if (tokens < permits) return false;
        tokens -= permits;
        return true;
    }

    public synchronized int availableTokens() {
        refill();
        return (int) Math.floor(tokens);
    }

    public int capacity() {
        return capacity;
    }

    private void refill() {
        long now = nanoTime.getAsLong();
        long elapsed = now - lastRefillNanos;
        if (elapsed > 0) { // a clock that went backwards contributes nothing
            // Multiply first, divide once: 250_000_000 * 1.0 / 1e9 is exactly 0.25, 250_000_000 * 1e-9 is not.
            tokens = Math.min(capacity, tokens + elapsed * refillPerSecond / 1_000_000_000.0);
            lastRefillNanos = now;
        }
    }
}
