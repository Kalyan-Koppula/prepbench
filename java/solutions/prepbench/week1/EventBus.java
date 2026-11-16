package prepbench.week1;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.BiConsumer;
import java.util.function.Consumer;

/**
 * A single-threaded, in-process event bus: subscribe by class, polymorphic delivery in subscription order.
 */
public final class EventBus {

    @FunctionalInterface
    public interface Subscription {
        void unsubscribe();
    }

    private final BiConsumer<Object, RuntimeException> errorHandler;
    private final Map<Class<?>, List<Registration<?>>> listeners = new HashMap<>();
    private long nextSeq;

    private record Registration<E>(long seq, Class<E> type, Consumer<? super E> listener) {
        void deliver(Object event) {
            // The only cast: type.isInstance(event) was checked by the caller, so Class.cast is safe.
            listener.accept(type.cast(event));
        }
    }

    public EventBus() {
        this((event, error) -> { });
    }

    public EventBus(BiConsumer<Object, RuntimeException> errorHandler) {
        this.errorHandler = Objects.requireNonNull(errorHandler);
    }

    public <E> Subscription subscribe(Class<E> eventType, Consumer<? super E> listener) {
        Objects.requireNonNull(eventType);
        Objects.requireNonNull(listener);
        Registration<E> reg = new Registration<>(nextSeq++, eventType, listener);
        listeners.computeIfAbsent(eventType, k -> new ArrayList<>()).add(reg);
        return () -> {
            List<Registration<?>> list = listeners.get(eventType);
            if (list != null && list.remove(reg) && list.isEmpty()) listeners.remove(eventType);
        };
    }

    public int publish(Object event) {
        Objects.requireNonNull(event);
        // Snapshot first so listeners may (un)subscribe while we iterate.
        List<Registration<?>> matching = new ArrayList<>();
        for (Map.Entry<Class<?>, List<Registration<?>>> e : listeners.entrySet()) {
            if (e.getKey().isInstance(event)) matching.addAll(e.getValue());
        }
        matching.sort(Comparator.comparingLong(Registration::seq));
        for (Registration<?> reg : matching) {
            try {
                reg.deliver(event);
            } catch (RuntimeException ex) {
                errorHandler.accept(event, ex);
            }
        }
        return matching.size();
    }

    public int listenerCount(Class<?> eventType) {
        return listeners.getOrDefault(eventType, List.of()).size();
    }

    public int listenerCount() {
        return listeners.values().stream().mapToInt(List::size).sum();
    }
}
