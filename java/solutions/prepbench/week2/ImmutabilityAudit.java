package prepbench.week2;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Date;
import java.util.List;
import java.util.Objects;

/**
 * The fixed Booking: final fields, defensive copies in and out, with* methods, value semantics.
 */
public final class ImmutabilityAudit {

    private ImmutabilityAudit() {}

    public static final class Booking {
        private final String id;
        private final List<String> guests;
        private final Date checkIn;
        private final int[] roomNumbers;

        public Booking(String id, List<String> guests, Date checkIn, int[] roomNumbers) {
            this.id = Objects.requireNonNull(id, "id");
            this.guests = List.copyOf(guests);                 // copy + unmodifiable, rejects null elements
            this.checkIn = new Date(checkIn.getTime());        // Date is mutable: never keep the caller's
            this.roomNumbers = roomNumbers.clone();            // arrays are always mutable
        }

        public String getId() {
            return id;
        }

        public List<String> getGuests() {
            return guests; // already unmodifiable, and nobody else holds a reference
        }

        public Date getCheckIn() {
            return new Date(checkIn.getTime()); // copy on the way out too
        }

        public int[] getRoomNumbers() {
            return roomNumbers.clone();
        }

        public Booking withGuest(String guest) {
            List<String> more = new ArrayList<>(guests);
            more.add(Objects.requireNonNull(guest, "guest"));
            return new Booking(id, more, checkIn, roomNumbers);
        }

        public Booking withCheckIn(Date checkIn) {
            return new Booking(id, guests, checkIn, roomNumbers);
        }

        @Override
        public boolean equals(Object o) {
            return o instanceof Booking b
                    && id.equals(b.id)
                    && guests.equals(b.guests)
                    && checkIn.equals(b.checkIn)
                    && Arrays.equals(roomNumbers, b.roomNumbers); // Objects.equals on arrays is identity
        }

        @Override
        public int hashCode() {
            return Objects.hash(id, guests, checkIn, Arrays.hashCode(roomNumbers));
        }

        @Override
        public String toString() {
            return "Booking[id=" + id + ", guests=" + guests + ", checkIn=" + checkIn.getTime()
                    + ", roomNumbers=" + Arrays.toString(roomNumbers) + "]";
        }
    }
}
