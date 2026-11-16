package prepbench.week1;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import prepbench.week1.EventBus.Subscription;

class EventBusTest {

    sealed interface DomainEvent permits UserCreated, OrderPlaced {}

    record UserCreated(String name) implements DomainEvent {}

    record OrderPlaced(int id) implements DomainEvent {}

    @Test
    void deliversToListenersOfTheExactType() {
        EventBus bus = new EventBus();
        List<String> names = new ArrayList<>();
        bus.subscribe(UserCreated.class, e -> names.add(e.name()));

        assertEquals(1, bus.publish(new UserCreated("ada")));
        assertEquals(0, bus.publish(new OrderPlaced(1)), "no listener for OrderPlaced");
        assertEquals(0, bus.publish("a string"));
        assertEquals(List.of("ada"), names);
    }

    @Test
    void deliversToSupertypeAndInterfaceListeners() {
        EventBus bus = new EventBus();
        List<String> seen = new ArrayList<>();
        bus.subscribe(DomainEvent.class, e -> seen.add("domain:" + e));
        bus.subscribe(Object.class, e -> seen.add("object:" + e));
        bus.subscribe(OrderPlaced.class, e -> seen.add("order:" + e.id()));

        assertEquals(3, bus.publish(new OrderPlaced(7)));
        assertEquals(List.of("domain:OrderPlaced[id=7]", "object:OrderPlaced[id=7]", "order:7"), seen);

        seen.clear();
        assertEquals(1, bus.publish(42), "Integer only matches the Object listener");
        assertEquals(List.of("object:42"), seen);
    }

    @Test
    void deliveryFollowsSubscriptionOrderAcrossTypes() {
        EventBus bus = new EventBus();
        List<String> order = new ArrayList<>();
        bus.subscribe(Object.class, e -> order.add("first-object"));
        bus.subscribe(String.class, e -> order.add("second-string"));
        bus.subscribe(CharSequence.class, e -> order.add("third-charsequence"));
        bus.subscribe(String.class, e -> order.add("fourth-string"));
        bus.subscribe(Integer.class, e -> order.add("never"));

        assertEquals(4, bus.publish("hi"));
        assertEquals(List.of("first-object", "second-string", "third-charsequence", "fourth-string"), order);
    }

    @Test
    void listenerParameterMayBeASupertypeOfTheEvent() {
        EventBus bus = new EventBus();
        List<Object> seen = new ArrayList<>();
        // Consumer<? super E>: a Consumer<Object> is a valid listener for UserCreated.
        java.util.function.Consumer<Object> anything = seen::add;
        bus.subscribe(UserCreated.class, anything);
        bus.publish(new UserCreated("x"));
        bus.publish(new OrderPlaced(1));
        assertEquals(List.of(new UserCreated("x")), seen);
    }

    @Test
    void unsubscribeStopsDeliveryAndIsIdempotent() {
        EventBus bus = new EventBus();
        List<String> seen = new ArrayList<>();
        Subscription a = bus.subscribe(String.class, e -> seen.add("a:" + e));
        Subscription b = bus.subscribe(String.class, e -> seen.add("b:" + e));
        assertEquals(2, bus.listenerCount(String.class));
        assertEquals(2, bus.listenerCount());

        a.unsubscribe();
        a.unsubscribe();
        assertEquals(1, bus.listenerCount(String.class));
        assertEquals(1, bus.publish("x"));
        assertEquals(List.of("b:x"), seen);

        b.unsubscribe();
        assertEquals(0, bus.listenerCount(String.class));
        assertEquals(0, bus.listenerCount());
        assertEquals(0, bus.publish("y"));
    }

    @Test
    void aThrowingListenerDoesNotStopTheOthers() {
        List<String> errors = new ArrayList<>();
        EventBus bus = new EventBus((event, error) -> errors.add(event + " -> " + error.getMessage()));
        List<String> seen = new ArrayList<>();
        bus.subscribe(String.class, e -> seen.add("1"));
        bus.subscribe(String.class, e -> { throw new IllegalStateException("listener 2 broke"); });
        bus.subscribe(String.class, e -> seen.add("3"));

        assertEquals(3, bus.publish("evt"), "all three were invoked");
        assertEquals(List.of("1", "3"), seen);
        assertEquals(List.of("evt -> listener 2 broke"), errors);
    }

    @Test
    void errorHandlerReceivesTheEventAndTheExactException() {
        AtomicReference<Object> event = new AtomicReference<>();
        AtomicReference<RuntimeException> error = new AtomicReference<>();
        EventBus bus = new EventBus((e, ex) -> { event.set(e); error.set(ex); });
        IllegalArgumentException boom = new IllegalArgumentException("boom");
        bus.subscribe(Integer.class, e -> { throw boom; });
        bus.publish(5);
        assertEquals(5, event.get());
        assertSame(boom, error.get());
    }

    @Test
    void defaultBusSwallowsListenerErrors() {
        EventBus bus = new EventBus();
        bus.subscribe(Object.class, e -> { throw new RuntimeException("ignored"); });
        assertDoesNotThrow(() -> bus.publish("x"));
    }

    @Test
    void unsubscribingFromInsideAListenerDoesNotBreakTheCurrentDelivery() {
        EventBus bus = new EventBus();
        List<String> seen = new ArrayList<>();
        AtomicReference<Subscription> self = new AtomicReference<>();
        self.set(bus.subscribe(String.class, e -> { seen.add("self:" + e); self.get().unsubscribe(); }));
        bus.subscribe(String.class, e -> seen.add("other:" + e));

        assertDoesNotThrow(() -> bus.publish("one"), "must not throw ConcurrentModificationException");
        assertEquals(List.of("self:one", "other:one"), seen);
        assertEquals(1, bus.listenerCount(String.class));

        bus.publish("two");
        assertEquals(List.of("self:one", "other:one", "other:two"), seen);
    }

    @Test
    void subscribingFromInsideAListenerTakesEffectForTheNextEvent() {
        EventBus bus = new EventBus();
        List<String> seen = new ArrayList<>();
        bus.subscribe(String.class, e -> {
            seen.add("outer:" + e);
            if (bus.listenerCount(String.class) == 1) bus.subscribe(String.class, inner -> seen.add("inner:" + inner));
        });

        assertEquals(1, assertDoesNotThrow(() -> bus.publish("one")));
        assertEquals(List.of("outer:one"), seen);
        assertEquals(2, bus.publish("two"));
        assertEquals(List.of("outer:one", "outer:two", "inner:two"), seen);
    }

    @Test
    void nullsAreRejected() {
        EventBus bus = new EventBus();
        assertThrows(NullPointerException.class, () -> bus.subscribe(null, e -> { }));
        assertThrows(NullPointerException.class, () -> bus.subscribe(String.class, null));
        assertThrows(NullPointerException.class, () -> bus.publish(null));
    }
}
