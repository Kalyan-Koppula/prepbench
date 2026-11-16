package prepbench.week2;

import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;

/**
 * Lazy initialisation that is safe to publish across threads, done three ways:
 * <ol>
 *   <li>{@link DoubleChecked}: the double-checked locking idiom, which is only correct because the field
 *       is {@code volatile} (the test checks that with reflection).</li>
 *   <li>{@link Atomic}: no lock at all; threads race to CAS a task into an {@link AtomicReference}, the
 *       winner runs the supplier, everyone else waits on the same task so the supplier still runs once.</li>
 *   <li>{@link Settings}: the initialization-on-demand holder idiom for a static singleton, where the JVM's
 *       class-loading lock does the synchronisation for you.</li>
 * </ol>
 * Constraints: the supplier runs exactly once even when many threads call {@code get()} at the same
 * instant, every caller gets the same instance, nothing is created before the first {@code get()}, and a
 * supplier returning null is a {@link NullPointerException}.
 * <p>
 * Interview angle: why DCL was broken before Java 5, what volatile actually guarantees, the holder idiom
 * as the simplest correct lazy singleton, and why "just make the method synchronized" costs on every call.
 */
public final class SafePublication {

    private SafePublication() {}

    public interface Lazy<T> {
        T get();

        boolean isInitialized();
    }

    public static <T> Lazy<T> doubleChecked(Supplier<? extends T> supplier) {
        return new DoubleChecked<>(supplier);
    }

    public static <T> Lazy<T> atomic(Supplier<? extends T> supplier) {
        return new Atomic<>(supplier);
    }

    public static final class DoubleChecked<T> implements Lazy<T> {
        private final Supplier<? extends T> supplier;
        private T value; // TODO this is not enough

        public DoubleChecked(Supplier<? extends T> supplier) {
            this.supplier = supplier;
        }

        @Override
        public T get() {
            // TODO check, lock, check again
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public boolean isInitialized() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    public static final class Atomic<T> implements Lazy<T> {
        private final Supplier<? extends T> supplier;
        private final AtomicReference<Object> ref = new AtomicReference<>();

        public Atomic(Supplier<? extends T> supplier) {
            this.supplier = supplier;
        }

        @Override
        public T get() {
            // TODO CAS a task in; the winner runs it, losers wait for it
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public boolean isInitialized() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    /** A static singleton via the holder idiom. The constructor counts how often it ran. */
    public static final class Settings {
        private static final AtomicInteger CREATIONS = new AtomicInteger();

        private Settings() {
            CREATIONS.incrementAndGet();
        }

        public static Settings instance() {
            // TODO holder idiom: a nested class whose static field is the instance
            throw new UnsupportedOperationException("TODO");
        }

        public static int creations() {
            return CREATIONS.get();
        }
    }
}
