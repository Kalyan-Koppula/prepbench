package prepbench.week1;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.IntFunction;
import org.junit.jupiter.api.Test;
import prepbench.week1.Retry.RetryExhaustedException;
import prepbench.week1.Retry.ThrowingSupplier;

class RetryTest {

    /** Fails with the given exceptions in order, then returns {@code value}. */
    private static <T> ThrowingSupplier<T> failingThen(AtomicInteger calls, T value, Exception... failures) {
        return () -> {
            int n = calls.getAndIncrement();
            if (n < failures.length) throw failures[n];
            return value;
        };
    }

    @Test
    void returnsImmediatelyOnSuccess() throws Exception {
        AtomicInteger calls = new AtomicInteger();
        assertEquals("ok", Retry.retry(failingThen(calls, "ok"), 3, e -> true));
        assertEquals(1, calls.get());
    }

    @Test
    void retriesUntilSuccessWithinBudget() throws Exception {
        AtomicInteger calls = new AtomicInteger();
        ThrowingSupplier<String> action = failingThen(calls, "ok", new IOException("1"), new IOException("2"));
        assertEquals("ok", Retry.retry(action, 3, e -> e instanceof IOException));
        assertEquals(3, calls.get());
    }

    @Test
    void exhaustionWrapsTheLastFailureAndReportsAttempts() {
        AtomicInteger calls = new AtomicInteger();
        IOException first = new IOException("1");
        IOException second = new IOException("2");
        IOException third = new IOException("3");
        ThrowingSupplier<String> action = failingThen(calls, "never", first, second, third, new IOException("4"));

        RetryExhaustedException ex = assertThrows(RetryExhaustedException.class,
                () -> Retry.retry(action, 3, e -> e instanceof IOException));
        assertEquals(3, ex.attempts());
        assertSame(third, ex.getCause(), "cause must be the last failure, not the first");
        assertEquals(3, calls.get(), "must stop at maxAttempts");
        assertTrue(ex.getMessage().contains("3"));
    }

    @Test
    void singleAttemptMeansNoRetry() {
        AtomicInteger calls = new AtomicInteger();
        RetryExhaustedException ex = assertThrows(RetryExhaustedException.class,
                () -> Retry.retry(failingThen(calls, "x", new IOException("once")), 1, e -> true));
        assertEquals(1, ex.attempts());
        assertEquals(1, calls.get());
    }

    @Test
    void nonRetryableUncheckedPropagatesUntouched() {
        AtomicInteger calls = new AtomicInteger();
        IllegalStateException boom = new IllegalStateException("bad state");
        ThrowingSupplier<String> action = failingThen(calls, "x", boom, new IOException("would be retried"));

        IllegalStateException thrown = assertThrows(IllegalStateException.class,
                () -> Retry.retry(action, 5, e -> e instanceof IOException));
        assertSame(boom, thrown);
        assertEquals(1, calls.get(), "no further attempts after a non-retryable failure");
    }

    @Test
    void nonRetryableCheckedIsWrappedBecauseItCannotBeDeclared() {
        AtomicInteger calls = new AtomicInteger();
        IOException io = new IOException("not retryable here");
        RetryExhaustedException ex = assertThrows(RetryExhaustedException.class,
                () -> Retry.retry(failingThen(calls, "x", io), 5, e -> e instanceof IllegalArgumentException));
        assertSame(io, ex.getCause());
        assertEquals(1, ex.attempts());
        assertEquals(1, calls.get());
    }

    @Test
    void errorsAreNeverRetried() {
        AtomicInteger calls = new AtomicInteger();
        ThrowingSupplier<String> action = () -> {
            calls.incrementAndGet();
            throw new AssertionError("bug");
        };
        assertThrows(AssertionError.class, () -> Retry.retry(action, 5, e -> true));
        assertEquals(1, calls.get());
    }

    @Test
    void predicateSeesTheActualException() throws Exception {
        List<Class<?>> seen = new ArrayList<>();
        AtomicInteger calls = new AtomicInteger();
        ThrowingSupplier<Integer> action = failingThen(calls, 1, new IOException("a"), new NumberFormatException("b"));
        assertEquals(1, Retry.retry(action, 3, e -> { seen.add(e.getClass()); return true; }));
        assertEquals(List.of(IOException.class, NumberFormatException.class), seen);
    }

    @Test
    void invalidAttemptCountIsRejectedBeforeRunning() {
        AtomicInteger calls = new AtomicInteger();
        assertThrows(IllegalArgumentException.class, () -> Retry.retry(failingThen(calls, "x"), 0, e -> true));
        assertThrows(IllegalArgumentException.class, () -> Retry.retry(failingThen(calls, "x"), -1, e -> true));
        assertEquals(0, calls.get());
    }

    @Test
    void backoffSleepsBetweenAttemptsButNotAfterTheLast() {
        List<Duration> slept = new ArrayList<>();
        AtomicInteger calls = new AtomicInteger();
        ThrowingSupplier<String> action = failingThen(calls, "x", new IOException("1"), new IOException("2"), new IOException("3"));
        IntFunction<Duration> backoff = n -> Duration.ofMillis(100L * n);

        assertThrows(RetryExhaustedException.class, () -> Retry.retry(action, 3, e -> true, backoff, slept::add));
        assertEquals(List.of(Duration.ofMillis(100), Duration.ofMillis(200)), slept);
    }

    @Test
    void backoffIsNotUsedOnSuccessOrNonRetryableFailure() throws Exception {
        List<Duration> slept = new ArrayList<>();
        assertEquals("ok", Retry.retry(() -> "ok", 3, e -> true, Retry.exponential(Duration.ofMillis(1), Duration.ofSeconds(1)), slept::add));
        assertThrows(IllegalStateException.class, () -> Retry.retry(() -> { throw new IllegalStateException(); }, 3, e -> false,
                Retry.exponential(Duration.ofMillis(1), Duration.ofSeconds(1)), slept::add));
        assertEquals(List.of(), slept);
    }

    @Test
    void backoffWithSuccessOnLaterAttemptSleepsOncePerFailure() throws Exception {
        List<Duration> slept = new ArrayList<>();
        AtomicInteger calls = new AtomicInteger();
        ThrowingSupplier<String> action = failingThen(calls, "ok", new IOException("1"));
        assertEquals("ok", Retry.retry(action, 3, e -> true, Retry.exponential(Duration.ofMillis(50), Duration.ofSeconds(5)), slept::add));
        assertEquals(List.of(Duration.ofMillis(50)), slept);
    }

    @Test
    void exponentialDoublesAndCaps() {
        IntFunction<Duration> backoff = Retry.exponential(Duration.ofMillis(100), Duration.ofMillis(1000));
        assertEquals(Duration.ofMillis(100), backoff.apply(1));
        assertEquals(Duration.ofMillis(200), backoff.apply(2));
        assertEquals(Duration.ofMillis(400), backoff.apply(3));
        assertEquals(Duration.ofMillis(800), backoff.apply(4));
        assertEquals(Duration.ofMillis(1000), backoff.apply(5));
        assertEquals(Duration.ofMillis(1000), backoff.apply(100), "large n must not overflow");
        assertInstanceOf(Duration.class, backoff.apply(1));
    }
}
