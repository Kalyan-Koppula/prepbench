package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTimeoutPreemptively;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Set;
import java.util.function.IntConsumer;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class OddEvenPrinterTest {

    @FunctionalInterface
    interface Printer {
        void print(int n, IntConsumer sink) throws InterruptedException;
    }

    record Event(int value, Thread thread) {}

    static Stream<Arguments> implementations() {
        return Stream.of(
                Arguments.of("semaphores", (Printer) OddEvenPrinter::printWithSemaphores),
                Arguments.of("monitor", (Printer) OddEvenPrinter::printWithMonitor));
    }

    private static List<Event> run(Printer printer, int n) throws InterruptedException {
        List<Event> events = Collections.synchronizedList(new ArrayList<>());
        printer.print(n, v -> events.add(new Event(v, Thread.currentThread())));
        return List.copyOf(events); // print() has joined both threads, so this snapshot is complete
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void printsOneToNInOrder(String name, Printer printer) {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            List<Event> events = run(printer, 25);
            assertEquals(IntStream.rangeClosed(1, 25).boxed().toList(), events.stream().map(Event::value).toList());
        });
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void oddsAndEvensComeFromTwoDifferentWorkerThreads(String name, Printer printer) {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            Thread caller = Thread.currentThread();
            List<Event> events = run(printer, 10);
            Set<Thread> oddThreads = events.stream().filter(e -> e.value() % 2 == 1).map(Event::thread).collect(java.util.stream.Collectors.toSet());
            Set<Thread> evenThreads = events.stream().filter(e -> e.value() % 2 == 0).map(Event::thread).collect(java.util.stream.Collectors.toSet());
            assertEquals(1, oddThreads.size(), "all odd values from one thread");
            assertEquals(1, evenThreads.size(), "all even values from one thread");
            Thread odd = oddThreads.iterator().next();
            Thread even = evenThreads.iterator().next();
            assertNotEquals(odd, even);
            assertNotEquals(caller, odd, "the caller must not print");
            assertNotEquals(caller, even);
            assertEquals("odd", odd.getName());
            assertEquals("even", even.getName());
            assertTrue(!odd.isAlive() && !even.isAlive(), "both threads are joined before print returns");
        });
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void edgeCases(String name, Printer printer) {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            assertEquals(List.of(), run(printer, 0).stream().map(Event::value).toList());
            assertEquals(List.of(1), run(printer, 1).stream().map(Event::value).toList());
            assertEquals(List.of(1, 2), run(printer, 2).stream().map(Event::value).toList());
            assertEquals(List.of(1, 2, 3), run(printer, 3).stream().map(Event::value).toList());
            assertThrows(IllegalArgumentException.class, () -> printer.print(-1, v -> { }));
        });
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void manyHandoffsDoNotDeadlockOrReorder(String name, Printer printer) {
        assertTimeoutPreemptively(Duration.ofSeconds(20), () -> {
            int n = 20_000;
            List<Event> events = run(printer, n);
            assertEquals(n, events.size());
            for (int i = 0; i < n; i++) assertEquals(i + 1, events.get(i).value(), "out of order at index " + i);
        });
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void canBeRunRepeatedly(String name, Printer printer) {
        assertTimeoutPreemptively(Duration.ofSeconds(10), () -> {
            for (int round = 0; round < 20; round++) {
                assertEquals(List.of(1, 2, 3, 4, 5), run(printer, 5).stream().map(Event::value).toList(), "round " + round);
            }
        });
    }
}
