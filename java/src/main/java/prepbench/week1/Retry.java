package prepbench.week1;

import java.time.Duration;
import java.util.function.Consumer;
import java.util.function.IntFunction;
import java.util.function.Predicate;

/**
 * A generic retry helper. {@code retry(action, 3, e -> e instanceof IOException)} runs {@code action} up to
 * three times, retrying only when the predicate accepts the failure, and finally throws
 * {@link RetryExhaustedException} whose cause is the last failure and whose {@code attempts()} says how many
 * runs happened.
 * <p>
 * Constraints: {@code maxAttempts < 1} is an {@link IllegalArgumentException}. A failure the predicate
 * rejects stops immediately: an unchecked exception (or Error) propagates as-is; a checked one cannot be
 * rethrown from a method that only declares {@code throws RetryExhaustedException}, so wrap it in
 * {@code RetryExhaustedException} with the attempts made so far. The backoff variant sleeps through the
 * injected {@code sleeper} between attempts (never after the last one) so tests stay instant.
 * <p>
 * Interview angle: checked vs unchecked exceptions and why {@code Supplier} cannot throw them, custom
 * exception design (carry the cause and context), and never-sleep-in-tests via injection.
 */
public final class Retry {

    private Retry() {}

    /** Like {@code Supplier<T>} but allowed to throw checked exceptions. */
    @FunctionalInterface
    public interface ThrowingSupplier<T> {
        T get() throws Exception;
    }

    /** Checked: the caller must decide what giving up means. */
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
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /**
     * Same, but after failed attempt {@code n} (1-based) and before the next one, call
     * {@code sleeper.accept(backoff.apply(n))}.
     */
    public static <T> T retry(ThrowingSupplier<T> action, int maxAttempts, Predicate<? super Exception> retryOn,
                              IntFunction<Duration> backoff, Consumer<Duration> sleeper) throws RetryExhaustedException {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Exponential backoff: {@code base * 2^(n-1)} capped at {@code max}. */
    public static IntFunction<Duration> exponential(Duration base, Duration max) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }
}
