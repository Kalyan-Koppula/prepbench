package prepbench.week2;

import java.util.concurrent.Semaphore;
import java.util.function.IntConsumer;

/**
 * Two threads print 1..n alternating, with semaphores and with the intrinsic monitor.
 */
public final class OddEvenPrinter {

    private OddEvenPrinter() {}

    public static void printWithSemaphores(int n, IntConsumer sink) throws InterruptedException {
        if (n < 0) throw new IllegalArgumentException("n must be >= 0");
        Semaphore oddTurn = new Semaphore(1);  // odd goes first
        Semaphore evenTurn = new Semaphore(0);
        Thread odd = new Thread(() -> {
            try {
                for (int i = 1; i <= n; i += 2) {
                    oddTurn.acquire();
                    sink.accept(i);
                    evenTurn.release(); // hand the baton over
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "odd");
        Thread even = new Thread(() -> {
            try {
                for (int i = 2; i <= n; i += 2) {
                    evenTurn.acquire();
                    sink.accept(i);
                    oddTurn.release();
                }
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }, "even");
        odd.start();
        even.start();
        odd.join();
        even.join();
    }

    public static void printWithMonitor(int n, IntConsumer sink) throws InterruptedException {
        if (n < 0) throw new IllegalArgumentException("n must be >= 0");
        Object lock = new Object();
        int[] next = {1}; // the value whose turn it is; guarded by lock
        Thread odd = new Thread(() -> worker(n, 1, next, lock, sink), "odd");
        Thread even = new Thread(() -> worker(n, 2, next, lock, sink), "even");
        odd.start();
        even.start();
        odd.join();
        even.join();
    }

    private static void worker(int n, int first, int[] next, Object lock, IntConsumer sink) {
        try {
            for (int i = first; i <= n; i += 2) {
                synchronized (lock) {
                    while (next[0] != i) lock.wait(); // loop: a notifyAll may wake us before it is our turn
                    sink.accept(i);
                    next[0]++;
                    lock.notifyAll();
                }
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }
}
