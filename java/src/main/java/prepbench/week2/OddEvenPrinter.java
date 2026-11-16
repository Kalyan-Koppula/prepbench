package prepbench.week2;

import java.util.concurrent.Semaphore;
import java.util.function.IntConsumer;

/**
 * Two threads print 1..n in order: one prints the odd numbers, the other the even ones, strictly
 * alternating. Done twice: with a pair of {@link Semaphore}s (odd starts with a permit, even with none,
 * each hands the permit to the other after printing) and with the intrinsic monitor (a shared "next"
 * counter guarded by {@code synchronized} with {@code wait}/{@code notifyAll}).
 * <p>
 * Constraints: each method starts exactly two threads, named {@code "odd"} and {@code "even"}, and joins
 * both before returning, so every value has reached {@code sink} when the call returns. Odd values are
 * delivered by the odd thread, even values by the even thread, never by the caller. {@code n < 0} throws
 * {@link IllegalArgumentException}; {@code n == 0} prints nothing but must still terminate.
 * <p>
 * Interview angle: the most common "write some threading code live" question; shows you can hand control
 * between threads without busy-waiting and that you know why the loop condition around wait() matters.
 */
public final class OddEvenPrinter {

    private OddEvenPrinter() {}

    public static void printWithSemaphores(int n, IntConsumer sink) throws InterruptedException {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public static void printWithMonitor(int n, IntConsumer sink) throws InterruptedException {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }
}
