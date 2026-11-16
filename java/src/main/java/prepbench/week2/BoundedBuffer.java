package prepbench.week2;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;

/**
 * A blocking FIFO buffer with a fixed capacity, implemented twice: with the intrinsic monitor
 * ({@code synchronized} / {@code wait} / {@code notifyAll}) and with a {@link ReentrantLock} and two
 * {@link Condition}s ({@code notFull}, {@code notEmpty}). {@code put} blocks while full, {@code take}
 * blocks while empty, both respond to interruption.
 * <p>
 * Constraints: always wait in a {@code while} loop, never an {@code if} (spurious wake-ups and the
 * "another thread got there first" race). With the monitor, use {@code notifyAll}; with conditions, signal
 * the specific condition. Null items throw {@link NullPointerException}; capacity below 1 throws
 * {@link IllegalArgumentException}. {@code size()} must be safe to call from any thread.
 * <p>
 * Interview angle: the producer/consumer problem, why wait() releases the lock, notify vs notifyAll,
 * what Condition adds over the monitor, and what {@code ArrayBlockingQueue} does for you in production.
 */
public interface BoundedBuffer<T> {

    void put(T item) throws InterruptedException;

    T take() throws InterruptedException;

    int size();

    int capacity();

    static <T> BoundedBuffer<T> withMonitor(int capacity) {
        return new Monitor<>(capacity);
    }

    static <T> BoundedBuffer<T> withLock(int capacity) {
        return new WithLock<>(capacity);
    }

    final class Monitor<T> implements BoundedBuffer<T> {
        private final int capacity;
        private final Deque<T> items = new ArrayDeque<>();

        public Monitor(int capacity) {
            // TODO validate
            this.capacity = capacity;
        }

        @Override
        public void put(T item) throws InterruptedException {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public T take() throws InterruptedException {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public int size() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public int capacity() {
            return capacity;
        }
    }

    final class WithLock<T> implements BoundedBuffer<T> {
        private final int capacity;
        private final Deque<T> items = new ArrayDeque<>();
        private final ReentrantLock lock = new ReentrantLock();
        private final Condition notFull = lock.newCondition();
        private final Condition notEmpty = lock.newCondition();

        public WithLock(int capacity) {
            // TODO validate
            this.capacity = capacity;
        }

        @Override
        public void put(T item) throws InterruptedException {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public T take() throws InterruptedException {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public int size() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public int capacity() {
            return capacity;
        }
    }
}
