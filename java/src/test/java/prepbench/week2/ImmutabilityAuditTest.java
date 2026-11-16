package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertNotSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.lang.reflect.Field;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;
import prepbench.week2.ImmutabilityAudit.Booking;

class ImmutabilityAuditTest {

    private static final long T0 = 1_700_000_000_000L;

    private static Booking booking() {
        return new Booking("b1", new ArrayList<>(List.of("ann", "bob")), new Date(T0), new int[] {101, 102});
    }

    @Test
    void readsBackWhatWasGiven() {
        Booking b = booking();
        assertEquals("b1", b.getId());
        assertEquals(List.of("ann", "bob"), b.getGuests());
        assertEquals(new Date(T0), b.getCheckIn());
        assertArrayEquals(new int[] {101, 102}, b.getRoomNumbers());
    }

    @Test
    void mutatingTheConstructorArgumentsAfterwardsDoesNotLeakIn() {
        List<String> guests = new ArrayList<>(List.of("ann"));
        Date checkIn = new Date(T0);
        int[] rooms = {101};
        Booking b = new Booking("b1", guests, checkIn, rooms);

        guests.add("eve");
        checkIn.setTime(0);
        rooms[0] = 999;

        assertEquals(List.of("ann"), b.getGuests());
        assertEquals(T0, b.getCheckIn().getTime());
        assertArrayEquals(new int[] {101}, b.getRoomNumbers());
    }

    @Test
    void returnedGuestsListCannotBeModified() {
        Booking b = booking();
        assertThrows(UnsupportedOperationException.class, () -> b.getGuests().add("eve"));
        assertThrows(UnsupportedOperationException.class, () -> b.getGuests().remove(0));
        assertThrows(UnsupportedOperationException.class, () -> b.getGuests().set(0, "x"));
        assertEquals(List.of("ann", "bob"), b.getGuests());
    }

    @Test
    void mutatingReturnedDateAndArrayDoesNotLeakOut() {
        Booking b = booking();
        b.getCheckIn().setTime(0);
        assertEquals(T0, b.getCheckIn().getTime(), "getCheckIn must return a copy");
        assertNotSame(b.getCheckIn(), b.getCheckIn());

        b.getRoomNumbers()[0] = 999;
        assertArrayEquals(new int[] {101, 102}, b.getRoomNumbers(), "getRoomNumbers must return a copy");
        assertNotSame(b.getRoomNumbers(), b.getRoomNumbers());
    }

    @Test
    void withMethodsReturnNewInstancesAndLeaveTheOriginalAlone() {
        Booking b = booking();
        Booking more = b.withGuest("cid");
        assertNotSame(b, more);
        assertEquals(List.of("ann", "bob"), b.getGuests());
        assertEquals(List.of("ann", "bob", "cid"), more.getGuests());
        assertEquals("b1", more.getId());
        assertArrayEquals(new int[] {101, 102}, more.getRoomNumbers());

        Date later = new Date(T0 + 86_400_000L);
        Booking moved = b.withCheckIn(later);
        later.setTime(0);
        assertEquals(T0, b.getCheckIn().getTime());
        assertEquals(T0 + 86_400_000L, moved.getCheckIn().getTime(), "withCheckIn must copy its argument too");
    }

    @Test
    void nullsAreRejected() {
        assertThrows(NullPointerException.class, () -> new Booking(null, List.of(), new Date(T0), new int[0]));
        assertThrows(NullPointerException.class, () -> new Booking("b", null, new Date(T0), new int[0]));
        assertThrows(NullPointerException.class, () -> new Booking("b", List.of(), null, new int[0]));
        assertThrows(NullPointerException.class, () -> new Booking("b", List.of(), new Date(T0), null));
        assertThrows(NullPointerException.class, () -> booking().withGuest(null));
        assertThrows(NullPointerException.class, () -> booking().withCheckIn(null));
    }

    @Test
    void valueEqualityIncludingArrayContents() {
        Booking a = booking();
        Booking b = booking();
        assertEquals(a, b);
        assertEquals(a.hashCode(), b.hashCode());
        assertNotEquals(a, new Booking("b1", List.of("ann", "bob"), new Date(T0), new int[] {101, 103}));
        assertNotEquals(a, new Booking("b2", List.of("ann", "bob"), new Date(T0), new int[] {101, 102}));
        assertNotEquals(a, new Booking("b1", List.of("bob", "ann"), new Date(T0), new int[] {101, 102}));
        assertNotEquals(a, new Booking("b1", List.of("ann", "bob"), new Date(T0 + 1), new int[] {101, 102}));
        assertNotEquals(a, null);
        assertNotEquals(a, "b1");
        Set<Booking> set = new HashSet<>(List.of(a, b, a.withGuest("cid")));
        assertEquals(2, set.size(), "usable as a hash key");
    }

    @Test
    void toStringShowsTheValues() {
        assertEquals("Booking[id=b1, guests=[ann, bob], checkIn=" + T0 + ", roomNumbers=[101, 102]]", booking().toString());
    }

    @Test
    void classAndFieldsAreFinalAndThereAreNoSetters() {
        assertTrue(Modifier.isFinal(Booking.class.getModifiers()), "class must be final so no subclass can add mutability");
        for (Field f : Booking.class.getDeclaredFields()) {
            if (f.isSynthetic()) continue;
            assertTrue(Modifier.isFinal(f.getModifiers()), f.getName() + " must be final");
            assertTrue(Modifier.isPrivate(f.getModifiers()), f.getName() + " must be private");
        }
        for (Method m : Booking.class.getDeclaredMethods()) {
            assertTrue(!m.getName().startsWith("set"), "no setters allowed: " + m.getName());
        }
    }
}
