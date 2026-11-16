package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class ThreadSafeCounterTest {

    private static final int THREADS = 8;
    private static final int PER_THREAD = 20_000;

    static Stream<Arguments> implementations() {
        return Stream.of(
                Arguments.of("synchronized", (Supplier<ThreadSafeCounter>) ThreadSafeCounter::synchronizedCounter),
                Arguments.of("atomic", (Supplier<ThreadSafeCounter>) ThreadSafeCounter::atomic),
                Arguments.of("adder", (Supplier<ThreadSafeCounter>) ThreadSafeCounter::adder));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void singleThreadedSemantics(String name, Supplier<ThreadSafeCounter> factory) {
        ThreadSafeCounter c = factory.get();
        assertEquals(0, c.get());
        c.increment();
        c.increment();
        assertEquals(2, c.get());
        c.add(40);
        assertEquals(42, c.get());
        c.add(-50);
        assertEquals(-8, c.get());
        c.add(0);
        assertEquals(-8, c.get());
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void noLostIncrementsUnderContention(String name, Supplier<ThreadSafeCounter> factory) {
        ThreadSafeCounter c = factory.get();
        hammer(c, () -> c.increment());
        assertEquals((long) THREADS * PER_THREAD, c.get());
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void mixedIncrementsAndAddsAreExact(String name, Supplier<ThreadSafeCounter> factory) {
        ThreadSafeCounter c = factory.get();
        hammer(c, () -> { c.increment(); c.add(3); c.add(-1); });
        assertEquals((long) THREADS * PER_THREAD * 3, c.get());
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void readsDuringWritesNeverSeeGarbage(String name, Supplier<ThreadSafeCounter> factory) {
        // Every write adds 1L << 32 + 1, so a torn/invalid read would show a mismatch between halves.
        ThreadSafeCounter c = factory.get();
        long unit = (1L << 32) + 1;
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            ExecutorService pool = Executors.newFixedThreadPool(THREADS + 1);
            try {
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> writers = new ArrayList<>();
                for (int t = 0; t < THREADS; t++) {
                    writers.add(pool.submit(() -> {
                        start.await();
                        for (int i = 0; i < PER_THREAD; i++) c.add(unit);
                        return null;
                    }));
                }
                Future<Integer> reader = pool.submit(() -> {
                    start.await();
                    int bad = 0;
                    for (int i = 0; i < PER_THREAD; i++) {
                        long v = c.get();
                        if ((v >>> 32) != (v & 0xFFFF_FFFFL)) bad++;
                    }
                    return bad;
                });
                start.countDown();
                for (Future<?> w : writers) w.get();
                assertEquals(0, reader.get(), "a read observed a value no writer ever produced");
                assertEquals(unit * THREADS * PER_THREAD, c.get());
            } finally {
                pool.shutdownNow();
            }
        });
    }

    private static void hammer(ThreadSafeCounter c, Runnable op) {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            ExecutorService pool = Executors.newFixedThreadPool(THREADS);
            try {
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> done = new ArrayList<>();
                for (int t = 0; t < THREADS; t++) {
                    done.add(pool.submit(() -> {
                        start.await(); // everyone starts together to maximise contention
                        for (int i = 0; i < PER_THREAD; i++) op.run();
                        return null;
                    }));
                }
                start.countDown();
                for (Future<?> f : done) f.get();
            } finally {
                pool.shutdownNow();
            }
        });
    }
}
