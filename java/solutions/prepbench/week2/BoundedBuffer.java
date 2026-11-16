package prepbench.week2;

import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Objects;
import java.util.concurrent.locks.Condition;
import java.util.concurrent.locks.ReentrantLock;

/**
 * A blocking FIFO buffer, with the intrinsic monitor and with ReentrantLock + Conditions.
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

    private static void checkCapacity(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be >= 1, was " + capacity);
    }

    final class Monitor<T> implements BoundedBuffer<T> {
        private final int capacity;
        private final Deque<T> items = new ArrayDeque<>();

        public Monitor(int capacity) {
            checkCapacity(capacity);
            this.capacity = capacity;
        }

        @Override
        public synchronized void put(T item) throws InterruptedException {
            Objects.requireNonNull(item);
            while (items.size() == capacity) wait(); // while, not if: re-check after every wake-up
            items.addLast(item);
            notifyAll(); // wake consumers; notify() could wake another producer and deadlock
        }

        @Override
        public synchronized T take() throws InterruptedException {
            while (items.isEmpty()) wait();
            T item = items.removeFirst();
            notifyAll();
            return item;
        }

        @Override
        public synchronized int size() {
            return items.size();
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
            checkCapacity(capacity);
            this.capacity = capacity;
        }

        @Override
        public void put(T item) throws InterruptedException {
            Objects.requireNonNull(item);
            lock.lockInterruptibly();
            try {
                while (items.size() == capacity) notFull.await();
                items.addLast(item);
                notEmpty.signal(); // one waiting consumer is enough: exactly one item was added
            } finally {
                lock.unlock();
            }
        }

        @Override
        public T take() throws InterruptedException {
            lock.lockInterruptibly();
            try {
                while (items.isEmpty()) notEmpty.await();
                T item = items.removeFirst();
                notFull.signal();
                return item;
            } finally {
                lock.unlock();
            }
        }

        @Override
        public int size() {
            lock.lock();
            try {
                return items.size();
            } finally {
                lock.unlock();
            }
        }

        @Override
        public int capacity() {
            return capacity;
        }
    }
}
