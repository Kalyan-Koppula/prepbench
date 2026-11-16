package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;
import java.util.function.Supplier;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;
import prepbench.week2.SafePublication.Lazy;
import prepbench.week2.SafePublication.Settings;

class SafePublicationTest {

    private static final int THREADS = 32;

    static Stream<Arguments> implementations() {
        return Stream.of(
                Arguments.of("doubleChecked", (Function<Supplier<Object>, Lazy<Object>>) SafePublication::doubleChecked),
                Arguments.of("atomic", (Function<Supplier<Object>, Lazy<Object>>) SafePublication::atomic));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void nothingHappensUntilFirstGet(String name, Function<Supplier<Object>, Lazy<Object>> factory) {
        AtomicInteger calls = new AtomicInteger();
        Lazy<Object> lazy = factory.apply(() -> { calls.incrementAndGet(); return new Object(); });
        assertEquals(0, calls.get());
        assertFalse(lazy.isInitialized());
        Object first = lazy.get();
        assertEquals(1, calls.get());
        assertTrue(lazy.isInitialized());
        assertSame(first, lazy.get());
        assertSame(first, lazy.get());
        assertEquals(1, calls.get(), "supplier must not run again");
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void nullFromSupplierIsRejected(String name, Function<Supplier<Object>, Lazy<Object>> factory) {
        Lazy<Object> lazy = factory.apply(() -> null);
        assertThrows(NullPointerException.class, lazy::get);
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void supplierExceptionsPropagateToTheCaller(String name, Function<Supplier<Object>, Lazy<Object>> factory) {
        Lazy<Object> lazy = factory.apply(() -> { throw new IllegalStateException("config missing"); });
        IllegalStateException e = assertThrows(IllegalStateException.class, lazy::get);
        assertEquals("config missing", e.getMessage());
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void initialisesExactlyOnceUnderContention(String name, Function<Supplier<Object>, Lazy<Object>> factory) {
        assertTimeoutPreemptively(Duration.ofSeconds(20), () -> {
            for (int round = 0; round < 20; round++) {
                AtomicInteger calls = new AtomicInteger();
                Lazy<Object> lazy = factory.apply(() -> {
                    Thread.yield(); // widen the window in which a second caller could sneak in
                    calls.incrementAndGet();
                    return new Object();
                });
                ExecutorService pool = Executors.newFixedThreadPool(THREADS);
                try {
                    CountDownLatch ready = new CountDownLatch(THREADS);
                    CountDownLatch go = new CountDownLatch(1);
                    List<Future<Object>> results = new ArrayList<>();
                    for (int t = 0; t < THREADS; t++) {
                        results.add(pool.submit(() -> {
                            ready.countDown();
                            go.await();
                            Object v = lazy.get();
                            for (int i = 0; i < 100; i++) assertSame(v, lazy.get());
                            return v;
                        }));
                    }
                    ready.await();
                    go.countDown(); // everyone hits get() at once
                    Object first = results.get(0).get();
                    for (Future<Object> r : results) assertSame(first, r.get(), "every thread must see the same instance");
                    assertEquals(1, calls.get(), "round " + round + ": supplier ran more than once");
                } finally {
                    pool.shutdownNow();
                }
            }
        });
    }

    @Test
    void doubleCheckedLockingNeedsAVolatileField() {
        List<Field> volatileFields = Arrays.stream(SafePublication.DoubleChecked.class.getDeclaredFields())
                .filter(f -> Modifier.isVolatile(f.getModifiers()))
                .toList();
        assertFalse(volatileFields.isEmpty(), "DCL without volatile is the classic broken idiom");
    }

    @Test
    void atomicVariantHoldsNoLockOnTheFastPath() throws Exception {
        Lazy<Object> lazy = SafePublication.atomic(Object::new);
        lazy.get();
        assertFalse(Modifier.isSynchronized(SafePublication.Atomic.class.getMethod("get").getModifiers()),
                "the point of the AtomicReference version is to avoid synchronized");
    }

    @Test
    void holderIdiomIsLazyAndCreatesExactlyOneInstance() {
        // Both checks live in one test on purpose: no other test touches Settings, so this is the first use.
        assertEquals(0, Settings.creations(), "loading SafePublication must not create the singleton");
        assertTimeoutPreemptively(Duration.ofSeconds(20), () -> {
            ExecutorService pool = Executors.newFixedThreadPool(THREADS);
            try {
                CountDownLatch ready = new CountDownLatch(THREADS);
                CountDownLatch go = new CountDownLatch(1);
                List<Future<Settings>> results = new ArrayList<>();
                for (int t = 0; t < THREADS; t++) {
                    results.add(pool.submit(() -> {
                        ready.countDown();
                        go.await();
                        return Settings.instance();
                    }));
                }
                ready.await();
                go.countDown();
                Settings first = results.get(0).get();
                for (Future<Settings> r : results) assertSame(first, r.get());
            } finally {
                pool.shutdownNow();
            }
        });
        assertEquals(1, Settings.creations());
        assertSame(Settings.instance(), Settings.instance());
        assertEquals(1, Settings.creations());
    }
}
