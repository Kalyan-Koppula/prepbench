package prepbench.week2;

import java.time.Duration;
import java.util.List;
import java.util.OptionalDouble;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Executor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

/**
 * Fan out one CompletableFuture per partition on the given executor, fan the partial Stats back in.
 */
public final class ParallelAggregator {

    private ParallelAggregator() {}

    public record Stats(long count, long sum) {
        public static final Stats EMPTY = new Stats(0, 0);

        public static Stats of(List<Integer> partition) {
            long sum = 0;
            for (int v : partition) sum += v; // unboxing a null element throws NPE, as specified
            return new Stats(partition.size(), sum);
        }

        public Stats merge(Stats other) {
            return new Stats(count + other.count, sum + other.sum);
        }

        public OptionalDouble average() {
            return count == 0 ? OptionalDouble.empty() : OptionalDouble.of((double) sum / count);
        }
    }

    public static final class AggregationException extends RuntimeException {
        public AggregationException(Throwable cause) {
            super("aggregation failed: " + cause, cause);
        }
    }

    public static CompletableFuture<Stats> aggregateAsync(List<List<Integer>> partitions, Executor executor) {
        List<CompletableFuture<Stats>> parts = partitions.stream()
                .map(p -> CompletableFuture.supplyAsync(() -> Stats.of(p), executor))
                .toList();
        // allOf completes when every part has; by then join() on each part cannot block.
        return CompletableFuture.allOf(parts.toArray(CompletableFuture[]::new))
                .thenApply(v -> parts.stream().map(CompletableFuture::join).reduce(Stats.EMPTY, Stats::merge));
    }

    public static Stats aggregate(List<List<Integer>> partitions, Executor executor) {
        try {
            return aggregateAsync(partitions, executor).join();
        } catch (CompletionException e) {
            throw new AggregationException(e.getCause());
        }
    }

    public static Stats aggregate(List<List<Integer>> partitions, Executor executor, Duration timeout)
            throws TimeoutException {
        try {
            return aggregateAsync(partitions, executor).get(timeout.toNanos(), TimeUnit.NANOSECONDS);
        } catch (ExecutionException e) {
            throw new AggregationException(e.getCause());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt(); // never swallow: restore the flag for the caller
            throw new AggregationException(e);
        }
    }
}
