package prepbench.week1;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.function.BiConsumer;
import java.util.function.Consumer;

/**
 * A single-threaded, in-process event bus (observer pattern). Listeners subscribe by event class and
 * receive every published event that {@code isInstance} of that class, so a listener for
 * {@code Object} sees everything and one for an interface sees all its implementations.
 * <p>
 * Constraints: delivery is in subscription order regardless of the type subscribed to. A listener that
 * throws must not stop delivery to the others: the exception goes to the error handler (the no-arg
 * constructor installs one that swallows). Subscribing or unsubscribing from inside a listener must not
 * throw {@link java.util.ConcurrentModificationException} and must not affect the delivery in progress.
 * {@code publish} returns how many listeners were invoked. Store listeners in a
 * {@code Map<Class<?>, List<...>>}; the unchecked cast from {@code Consumer<?>} should happen exactly once.
 * <p>
 * Interview angle: generics with wildcards and bounded type parameters, iterating while mutating, and what
 * "observer" buys you over direct calls.
 */
public final class EventBus {

    @FunctionalInterface
    public interface Subscription {
        /** Idempotent. */
        void unsubscribe();
    }

    private final BiConsumer<Object, RuntimeException> errorHandler;
    private final Map<Class<?>, List<Registration<?>>> listeners = new HashMap<>();
    private long nextSeq;

    private record Registration<E>(long seq, Class<E> type, Consumer<? super E> listener) {
        void deliver(Object event) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    public EventBus() {
        this((event, error) -> { });
    }

    public EventBus(BiConsumer<Object, RuntimeException> errorHandler) {
        this.errorHandler = errorHandler;
    }

    public <E> Subscription subscribe(Class<E> eventType, Consumer<? super E> listener) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Deliver to every matching listener in subscription order; returns the number invoked. */
    public int publish(Object event) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Listeners registered for exactly this type. */
    public int listenerCount(Class<?> eventType) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public int listenerCount() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }
}
