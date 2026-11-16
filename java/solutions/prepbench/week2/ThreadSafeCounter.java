package prepbench.week2;

import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.LongAdder;

/**
 * One counter, three thread-safe implementations: synchronized, AtomicLong, LongAdder.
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
        public synchronized void increment() {
            count++;
        }

        @Override
        public synchronized void add(long delta) {
            count += delta;
        }

        @Override
        public synchronized long get() {
            return count; // synchronized here too: a plain read of a long is not even guaranteed atomic
        }
    }

    final class Atomic implements ThreadSafeCounter {
        private final AtomicLong count = new AtomicLong();

        @Override
        public void increment() {
            count.incrementAndGet();
        }

        @Override
        public void add(long delta) {
            count.addAndGet(delta);
        }

        @Override
        public long get() {
            return count.get();
        }
    }

    final class Adder implements ThreadSafeCounter {
        private final LongAdder count = new LongAdder();

        @Override
        public void increment() {
            count.increment();
        }

        @Override
        public void add(long delta) {
            count.add(delta);
        }

        @Override
        public long get() {
            return count.sum(); // sums the stripes; only exact once writers are quiescent
        }
    }
}
