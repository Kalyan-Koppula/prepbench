package prepbench.week2;

import java.util.Date;
import java.util.List;

/**
 * Immutability audit. {@link Booking} below is "immutable" the way a lot of production code is: no setters,
 * so it must be fine. It is not. The constructor keeps references to a mutable {@code List}, a mutable
 * {@code Date} and an array, the getters hand them straight back, and the fields are not even final.
 * Fix it without changing the public API: defensive copies in and out (or unmodifiable views out),
 * {@code final} fields, {@code with*} methods that return new instances, and value-based
 * {@code equals}/{@code hashCode}/{@code toString}.
 * <p>
 * Constraints: {@code getGuests()} must be unmodifiable; {@code getCheckIn()} and {@code getRoomNumbers()}
 * must return copies; nulls throw {@link NullPointerException}. The test uses reflection to check that
 * the class and every field are final.
 * <p>
 * Interview angle: Effective Java item 17 and 50, why {@code Date} is the classic leak, {@code List.copyOf}
 * vs {@code Collections.unmodifiableList}, and why immutable objects are free to share across threads.
 */
public final class ImmutabilityAudit {

    private ImmutabilityAudit() {}

    public static final class Booking {
        private String id;
        private List<String> guests;
        private Date checkIn;
        private int[] roomNumbers;

        public Booking(String id, List<String> guests, Date checkIn, int[] roomNumbers) {
            // TODO validate and copy
            this.id = id;
            this.guests = guests;
            this.checkIn = checkIn;
            this.roomNumbers = roomNumbers;
        }

        public String getId() {
            return id;
        }

        public List<String> getGuests() {
            // TODO
            return guests;
        }

        public Date getCheckIn() {
            // TODO
            return checkIn;
        }

        public int[] getRoomNumbers() {
            // TODO
            return roomNumbers;
        }

        /** A new booking with the guest appended; this one is unchanged. */
        public Booking withGuest(String guest) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        /** A new booking with a different check-in; this one is unchanged. */
        public Booking withCheckIn(Date checkIn) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public boolean equals(Object o) {
            // TODO value-based, arrays compared by content
            return this == o;
        }

        @Override
        public int hashCode() {
            // TODO
            return System.identityHashCode(this);
        }

        /** {@code Booking[id=b1, guests=[ann, bob], checkIn=<epoch millis>, roomNumbers=[101, 102]]} */
        @Override
        public String toString() {
            // TODO
            return super.toString();
        }
    }
}
