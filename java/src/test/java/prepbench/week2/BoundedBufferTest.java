package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.locks.LockSupport;
import java.util.function.IntFunction;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class BoundedBufferTest {

    static Stream<Arguments> implementations() {
        return Stream.of(
                Arguments.of("monitor", (IntFunction<BoundedBuffer<Integer>>) BoundedBuffer::withMonitor),
                Arguments.of("lock", (IntFunction<BoundedBuffer<Integer>>) BoundedBuffer::withLock));
    }

    /** Poll until the thread parks in WAITING (wait()/Condition.await()) or the deadline passes. */
    private static void awaitWaiting(Thread t) {
        long deadline = System.nanoTime() + Duration.ofSeconds(5).toNanos();
        while (t.getState() != Thread.State.WAITING) {
            assertTrue(System.nanoTime() < deadline, "thread never blocked; state=" + t.getState());
            assertTrue(t.isAlive(), "thread finished instead of blocking");
            LockSupport.parkNanos(200_000);
        }
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void fifoSingleThreaded(String name, IntFunction<BoundedBuffer<Integer>> factory) throws InterruptedException {
        BoundedBuffer<Integer> buf = factory.apply(3);
        assertEquals(3, buf.capacity());
        assertEquals(0, buf.size());
        buf.put(1);
        buf.put(2);
        buf.put(3);
        assertEquals(3, buf.size());
        assertEquals(1, buf.take());
        assertEquals(2, buf.take());
        buf.put(4);
        assertEquals(3, buf.take());
        assertEquals(4, buf.take());
        assertEquals(0, buf.size());
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void validation(String name, IntFunction<BoundedBuffer<Integer>> factory) {
        assertThrows(IllegalArgumentException.class, () -> factory.apply(0));
        assertThrows(NullPointerException.class, () -> factory.apply(1).put(null));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void putBlocksWhenFullUntilATake(String name, IntFunction<BoundedBuffer<Integer>> factory) {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            BoundedBuffer<Integer> buf = factory.apply(2);
            buf.put(1);
            buf.put(2);
            AtomicBoolean putDone = new AtomicBoolean();
            Thread producer = new Thread(() -> {
                try {
                    buf.put(3);
                    putDone.set(true);
                } catch (InterruptedException ignored) {
                    // test fails below
                }
            });
            producer.start();
            awaitWaiting(producer);
            assertFalse(putDone.get(), "put must block while the buffer is full");
            assertEquals(2, buf.size());

            assertEquals(1, buf.take());
            producer.join(5_000);
            assertFalse(producer.isAlive(), "put must complete once there is room");
            assertTrue(putDone.get());
            assertEquals(2, buf.size());
            assertEquals(2, buf.take());
            assertEquals(3, buf.take());
        });
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void takeBlocksWhenEmptyUntilAPut(String name, IntFunction<BoundedBuffer<Integer>> factory) {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            BoundedBuffer<Integer> buf = factory.apply(1);
            AtomicInteger taken = new AtomicInteger(-1);
            Thread consumer = new Thread(() -> {
                try {
                    taken.set(buf.take());
                } catch (InterruptedException ignored) {
                    // test fails below
                }
            });
            consumer.start();
            awaitWaiting(consumer);
            assertEquals(-1, taken.get(), "take must block while empty");

            buf.put(99);
            consumer.join(5_000);
            assertFalse(consumer.isAlive());
            assertEquals(99, taken.get());
            assertEquals(0, buf.size());
        });
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void blockedTakeRespondsToInterrupt(String name, IntFunction<BoundedBuffer<Integer>> factory) {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            BoundedBuffer<Integer> buf = factory.apply(1);
            AtomicBoolean interrupted = new AtomicBoolean();
            Thread consumer = new Thread(() -> {
                try {
                    buf.take();
                } catch (InterruptedException e) {
                    interrupted.set(true);
                }
            });
            consumer.start();
            awaitWaiting(consumer);
            consumer.interrupt();
            consumer.join(5_000);
            assertFalse(consumer.isAlive());
            assertTrue(interrupted.get(), "a blocked take must throw InterruptedException");
            buf.put(1);
            assertEquals(1, buf.take(), "the buffer is still usable afterwards");
        });
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void singleProducerSingleConsumerPreservesOrder(String name, IntFunction<BoundedBuffer<Integer>> factory) {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            BoundedBuffer<Integer> buf = factory.apply(2);
            int n = 5_000;
            Thread producer = new Thread(() -> {
                try {
                    for (int i = 0; i < n; i++) buf.put(i);
                } catch (InterruptedException ignored) {
                    // test fails below
                }
            });
            List<Integer> received = new ArrayList<>();
            Thread consumer = new Thread(() -> {
                try {
                    for (int i = 0; i < n; i++) received.add(buf.take());
                } catch (InterruptedException ignored) {
                    // test fails below
                }
            });
            producer.start();
            consumer.start();
            producer.join();
            consumer.join();
            assertEquals(n, received.size());
            for (int i = 0; i < n; i++) assertEquals(i, received.get(i), "out of order at " + i);
        });
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void eightProducersEightConsumersLoseNothing(String name, IntFunction<BoundedBuffer<Integer>> factory) {
        assertTimeoutPreemptively(Duration.ofSeconds(20), () -> {
            int producers = 8;
            int consumers = 8;
            int perProducer = 2_000;
            BoundedBuffer<Integer> buf = factory.apply(4);
            ConcurrentHashMap<Integer, Integer> seen = new ConcurrentHashMap<>();
            ExecutorService pool = Executors.newFixedThreadPool(producers + consumers);
            try {
                CountDownLatch start = new CountDownLatch(1);
                List<Future<?>> tasks = new ArrayList<>();
                for (int p = 0; p < producers; p++) {
                    int base = p * perProducer;
                    tasks.add(pool.submit(() -> {
                        start.await();
                        for (int i = 0; i < perProducer; i++) buf.put(base + i);
                        return null;
                    }));
                }
                int perConsumer = producers * perProducer / consumers;
                for (int c = 0; c < consumers; c++) {
                    tasks.add(pool.submit(() -> {
                        start.await();
                        for (int i = 0; i < perConsumer; i++) seen.merge(buf.take(), 1, Integer::sum);
                        return null;
                    }));
                }
                start.countDown();
                for (Future<?> t : tasks) t.get();
            } finally {
                pool.shutdownNow();
            }
            assertEquals(producers * perProducer, seen.size(), "every item exactly once: missing items");
            assertTrue(seen.values().stream().allMatch(v -> v == 1), "every item exactly once: duplicates");
            assertEquals(0, buf.size());
        });
    }
}
