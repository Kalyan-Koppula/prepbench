package prepbench.week2;

import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.LongAdder;

/**
 * One counter, three thread-safe implementations behind the same interface: intrinsic locking with
 * {@code synchronized}, lock-free {@link AtomicLong} (CAS), and the striped {@link LongAdder} that trades a
 * slower {@code get()} for far less contention on writes.
 * <p>
 * Constraints: {@code increment} and {@code add} must never lose updates under contention, and {@code get}
 * must see a consistent value once all writers have finished (happens-before via the lock, the atomic, or
 * the adder). No {@code volatile long count; count++}: that is still a read-modify-write race.
 * <p>
 * Interview angle: why {@code count++} is not atomic, what {@code synchronized} guarantees (mutual
 * exclusion AND visibility), when CAS beats a lock, and why LongAdder exists.
 */
public interface ThreadSafeCounter {

    void increment();

    void add(long delta);

    long get();

    static ThreadSafeCounter synchronizedCounter() {
        return new Synchronized();
    }

    static ThreadSafeCounter atomic() {
        return new Atomic();
    }

    static ThreadSafeCounter adder() {
        return new Adder();
    }

    final class Synchronized implements ThreadSafeCounter {
        private long count;

        @Override
        public void increment() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public void add(long delta) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public long get() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    final class Atomic implements ThreadSafeCounter {
        private final AtomicLong count = new AtomicLong();

        @Override
        public void increment() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public void add(long delta) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public long get() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    final class Adder implements ThreadSafeCounter {
        private final LongAdder count = new LongAdder();

        @Override
        public void increment() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public void add(long delta) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public long get() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }
}
