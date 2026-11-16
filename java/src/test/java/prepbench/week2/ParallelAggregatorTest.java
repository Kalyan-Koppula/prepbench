package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Deque;
import java.util.List;
import java.util.OptionalDouble;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.CompletionException;
import java.util.concurrent.Executor;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeoutException;
import org.junit.jupiter.api.Test;
import prepbench.week2.ParallelAggregator.AggregationException;
import prepbench.week2.ParallelAggregator.Stats;

class ParallelAggregatorTest {

    /** Runs nothing until told to: makes "not done yet" and "timed out" deterministic. */
    static final class ManualExecutor implements Executor {
        private final Deque<Runnable> queue = new ArrayDeque<>();
        int submitted;

        @Override
        public void execute(Runnable task) {
            submitted++;
            queue.add(task);
        }

        void runAll() {
            Runnable r;
            while ((r = queue.poll()) != null) r.run();
        }
    }

    private static final List<List<Integer>> PARTS = List.of(List.of(1, 2, 3), List.of(), List.of(10), List.of(-4, 4));

    @Test
    void statsBasics() {
        assertEquals(new Stats(3, 6), Stats.of(List.of(1, 2, 3)));
        assertEquals(Stats.EMPTY, Stats.of(List.of()));
        assertEquals(new Stats(5, 16), new Stats(3, 6).merge(new Stats(2, 10)));
        assertEquals(OptionalDouble.of(2.0), new Stats(3, 6).average());
        assertEquals(OptionalDouble.of(2.5), new Stats(2, 5).average(), "integer division is a bug");
        assertEquals(OptionalDouble.empty(), Stats.EMPTY.average());
        assertThrows(NullPointerException.class, () -> Stats.of(Arrays.asList(1, null)));
        assertEquals(new Stats(2, 4_000_000_000L), Stats.of(List.of(2_000_000_000, 2_000_000_000)), "sum must be a long");
    }

    @Test
    void aggregatesOnTheGivenExecutorOnly() {
        ManualExecutor exec = new ManualExecutor();
        CompletableFuture<Stats> f = ParallelAggregator.aggregateAsync(PARTS, exec);
        assertFalse(f.isDone(), "nothing can be computed before the executor runs the tasks");
        assertTrue(exec.submitted >= PARTS.size(), "one task per partition must go through the executor");
        exec.runAll();
        assertTrue(f.isDone());
        assertEquals(new Stats(6, 16), f.join());
        assertEquals(OptionalDouble.of(16.0 / 6), f.join().average());
    }

    @Test
    void emptyPartitionListCompletesImmediately() {
        ManualExecutor exec = new ManualExecutor();
        CompletableFuture<Stats> f = ParallelAggregator.aggregateAsync(List.of(), exec);
        assertTrue(f.isDone());
        assertEquals(Stats.EMPTY, f.join());
        assertEquals(Stats.EMPTY, ParallelAggregator.aggregate(List.of(), exec));
    }

    @Test
    void blockingAggregateWithARealPool() {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            ExecutorService pool = Executors.newFixedThreadPool(4);
            try {
                List<List<Integer>> partitions = new ArrayList<>();
                long expectedSum = 0;
                for (int p = 0; p < 50; p++) {
                    List<Integer> part = new ArrayList<>();
                    for (int i = 0; i < 1_000; i++) {
                        part.add(p * 1_000 + i);
                        expectedSum += p * 1_000 + i;
                    }
                    partitions.add(part);
                }
                Stats stats = ParallelAggregator.aggregate(partitions, pool);
                assertEquals(50_000, stats.count());
                assertEquals(expectedSum, stats.sum());
            } finally {
                pool.shutdownNow();
            }
        });
    }

    @Test
    void aFailingPartitionFailsTheWholeAggregation() {
        ManualExecutor exec = new ManualExecutor();
        List<List<Integer>> parts = List.of(List.of(1), Arrays.asList(2, null), List.of(3));
        CompletableFuture<Stats> f = ParallelAggregator.aggregateAsync(parts, exec);
        assertFalse(f.isDone());
        exec.runAll();
        assertTrue(f.isCompletedExceptionally());
        CompletionException ce = assertThrows(CompletionException.class, f::join);
        assertInstanceOf(NullPointerException.class, ce.getCause());
    }

    @Test
    void blockingAggregateUnwrapsTheOriginalCause() {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            ExecutorService pool = Executors.newFixedThreadPool(2);
            try {
                List<List<Integer>> parts = List.of(List.of(1), Arrays.asList(2, null));
                AggregationException ex = assertThrows(AggregationException.class, () -> ParallelAggregator.aggregate(parts, pool));
                assertInstanceOf(NullPointerException.class, ex.getCause(), "cause must be unwrapped, not a CompletionException");
                AggregationException timed = assertThrows(AggregationException.class,
                        () -> ParallelAggregator.aggregate(parts, pool, Duration.ofSeconds(5)));
                assertInstanceOf(NullPointerException.class, timed.getCause(), "cause must be unwrapped, not an ExecutionException");
            } finally {
                pool.shutdownNow();
            }
        });
    }

    @Test
    void timedAggregateTimesOutWhenTheExecutorNeverRuns() {
        ManualExecutor stuck = new ManualExecutor();
        assertTimeoutPreemptively(Duration.ofSeconds(5), () ->
                assertThrows(TimeoutException.class, () -> ParallelAggregator.aggregate(PARTS, stuck, Duration.ofMillis(50))));
        assertTrue(stuck.submitted >= PARTS.size(), "tasks were submitted even though they never ran");
    }

    @Test
    void timedAggregateReturnsWhenDoneInTime() {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            ExecutorService pool = Executors.newFixedThreadPool(2);
            try {
                assertEquals(new Stats(6, 16), ParallelAggregator.aggregate(PARTS, pool, Duration.ofSeconds(5)));
            } finally {
                pool.shutdownNow();
            }
        });
    }

    @Test
    void timedAggregateRestoresTheInterruptFlag() {
        ManualExecutor stuck = new ManualExecutor();
        Thread.currentThread().interrupt(); // get(timeout) must throw InterruptedException at once
        try {
            assertThrows(AggregationException.class, () -> ParallelAggregator.aggregate(PARTS, stuck, Duration.ofSeconds(5)));
            assertTrue(Thread.currentThread().isInterrupted(), "InterruptedException must not be swallowed");
        } finally {
            Thread.interrupted(); // clear so later tests are unaffected
        }
    }
}
