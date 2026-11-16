package prepbench.week2;

import java.util.Objects;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.FutureTask;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.concurrent.atomic.AtomicReference;
import java.util.function.Supplier;

/**
 * Lazy initialisation that is safe to publish across threads: DCL with volatile, CAS on an
 * AtomicReference, and the holder idiom.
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
        // volatile: without it another thread may see a non-null reference to a half-constructed object.
        private volatile T value;

        public DoubleChecked(Supplier<? extends T> supplier) {
            this.supplier = Objects.requireNonNull(supplier);
        }

        @Override
        public T get() {
            T local = value; // one volatile read on the fast path instead of two
            if (local == null) {
                synchronized (this) {
                    local = value;
                    if (local == null) { // second check: someone may have won the lock before us
                        local = Objects.requireNonNull(supplier.get(), "supplier returned null");
                        value = local;
                    }
                }
            }
            return local;
        }

        @Override
        public boolean isInitialized() {
            return value != null;
        }
    }

    public static final class Atomic<T> implements Lazy<T> {
        private final Supplier<? extends T> supplier;
        private final AtomicReference<Object> ref = new AtomicReference<>(); // holds a FutureTask<T>

        public Atomic(Supplier<? extends T> supplier) {
            this.supplier = Objects.requireNonNull(supplier);
        }

        @Override
        @SuppressWarnings("unchecked")
        public T get() {
            FutureTask<T> task = (FutureTask<T>) ref.get();
            if (task == null) {
                // CAS the task, not the value: that is what keeps the supplier from running twice.
                FutureTask<T> mine = new FutureTask<>(() -> Objects.requireNonNull(supplier.get(), "supplier returned null"));
                if (ref.compareAndSet(null, mine)) {
                    task = mine;
                    task.run(); // the winner computes; losers block in task.get() below
                } else {
                    task = (FutureTask<T>) ref.get();
                }
            }
            try {
                return task.get();
            } catch (ExecutionException e) {
                if (e.getCause() instanceof RuntimeException re) throw re;
                throw new IllegalStateException(e.getCause());
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new IllegalStateException("interrupted while waiting for initialisation", e);
            }
        }

        @Override
        public boolean isInitialized() {
            Object task = ref.get();
            return task instanceof FutureTask<?> ft && ft.isDone();
        }
    }

    public static final class Settings {
        private static final AtomicInteger CREATIONS = new AtomicInteger();

        private Settings() {
            CREATIONS.incrementAndGet();
        }

        // Loaded (and therefore initialised) only on first access to Holder.INSTANCE; the JVM guarantees
        // class initialisation happens exactly once and is safely published.
        private static final class Holder {
            static final Settings INSTANCE = new Settings();
        }

        public static Settings instance() {
            return Holder.INSTANCE;
        }

        public static int creations() {
            return CREATIONS.get();
        }
    }
}
