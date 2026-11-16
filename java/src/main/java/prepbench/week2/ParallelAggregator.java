package prepbench.week2;

import java.time.Duration;
import java.util.List;
import java.util.OptionalDouble;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.Executor;
import java.util.concurrent.TimeoutException;

/**
 * Fan out one task per partition on the given {@link Executor} with {@link CompletableFuture}, fan the
 * partial {@link Stats} back in, and expose three entry points: non-blocking ({@link #aggregateAsync}),
 * blocking ({@link #aggregate(List, Executor)}), and blocking with a deadline.
 * <p>
 * Constraints: every partition is submitted to the executor (never computed on the caller's thread), and
 * the combine step is non-blocking ({@code allOf(...).thenApply(...)}, joining already-completed futures).
 * A failing partition makes the whole aggregation fail with {@link AggregationException} whose cause is
 * the original exception, unwrapped from {@code CompletionException}/{@code ExecutionException}. The timed
 * variant throws {@link TimeoutException} if the result is not ready in time and must not swallow
 * interruption. An empty partition list yields {@code Stats(0, 0)}.
 * <p>
 * Interview angle: CompletableFuture vs Future, join vs get, where exceptions go in an async pipeline,
 * why you pass an executor instead of using the common pool, and how to test async code deterministically.
 */
public final class ParallelAggregator {

    private ParallelAggregator() {}

    public record Stats(long count, long sum) {
        public static final Stats EMPTY = new Stats(0, 0);

        /** Count and sum of one partition. A null element is a NullPointerException. */
        public static Stats of(List<Integer> partition) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        public Stats merge(Stats other) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        /** Empty when count is 0. */
        public OptionalDouble average() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    public static final class AggregationException extends RuntimeException {
        public AggregationException(Throwable cause) {
            super("aggregation failed: " + cause, cause);
        }
    }

    /** One future per partition on {@code executor}, combined without blocking. */
    public static CompletableFuture<Stats> aggregateAsync(List<List<Integer>> partitions, Executor executor) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Block until done; failures surface as AggregationException with the original cause. */
    public static Stats aggregate(List<List<Integer>> partitions, Executor executor) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Block at most {@code timeout}; TimeoutException if the result is not ready by then. */
    public static Stats aggregate(List<List<Integer>> partitions, Executor executor, Duration timeout)
            throws TimeoutException {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }
}
