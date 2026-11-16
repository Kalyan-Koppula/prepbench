package prepbench.week1;

import java.time.Duration;
import java.util.function.Consumer;
import java.util.function.IntFunction;
import java.util.function.Predicate;

/**
 * A generic retry helper with an injectable sleeper so tests never wait.
 */
public final class Retry {

    private Retry() {}

    @FunctionalInterface
    public interface ThrowingSupplier<T> {
        T get() throws Exception;
    }

    public static final class RetryExhaustedException extends Exception {
        private final int attempts;

        public RetryExhaustedException(int attempts, Throwable cause) {
            super("gave up after " + attempts + " attempt(s): " + cause, cause);
            this.attempts = attempts;
        }

        public int attempts() {
            return attempts;
        }
    }

    public static <T> T retry(ThrowingSupplier<T> action, int maxAttempts, Predicate<? super Exception> retryOn)
            throws RetryExhaustedException {
        return retry(action, maxAttempts, retryOn, n -> Duration.ZERO, d -> { });
    }

    public static <T> T retry(ThrowingSupplier<T> action, int maxAttempts, Predicate<? super Exception> retryOn,
                              IntFunction<Duration> backoff, Consumer<Duration> sleeper) throws RetryExhaustedException {
        if (maxAttempts < 1) throw new IllegalArgumentException("maxAttempts must be >= 1, was " + maxAttempts);
        for (int attempt = 1; ; attempt++) {
            try {
                return action.get();
            } catch (RuntimeException e) {
                if (!retryOn.test(e)) throw e; // unchecked: pass straight through
                if (attempt == maxAttempts) throw new RetryExhaustedException(attempt, e);
            } catch (Exception e) {
                // Checked: the only checked type we may throw is RetryExhaustedException.
                if (!retryOn.test(e) || attempt == maxAttempts) throw new RetryExhaustedException(attempt, e);
            }
            sleeper.accept(backoff.apply(attempt));
        }
    }

    public static IntFunction<Duration> exponential(Duration base, Duration max) {
        return n -> {
            Duration d = base;
            // Double step by step and stop at the cap so a big n cannot overflow.
            for (int i = 1; i < n && d.compareTo(max) < 0; i++) d = d.multipliedBy(2);
            return d.compareTo(max) > 0 ? max : d;
        };
    }
}
