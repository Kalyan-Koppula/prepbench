package prepbench.week2;

import java.util.List;
import java.util.TreeMap;

/**
 * A set of disjoint half-open integer intervals {@code [start, end)} kept in a {@code TreeMap<Integer,
 * Integer>} from start to end. Adding merges with anything it overlaps or touches ({@code [1,3)} + {@code [3,5)}
 * = {@code [1,5)}); removing can trim or split an existing interval.
 * <p>
 * Constraints: every operation must use {@code floorEntry}/{@code ceilingEntry}/{@code subMap}-style
 * navigation rather than scanning the whole map. {@code start >= end} is an {@link IllegalArgumentException}.
 * {@code intervals()} returns them sorted. {@code totalCovered} is the sum of lengths.
 * <p>
 * Interview angle: LeetCode "Range Module"/"merge intervals" done with the JDK's navigable map instead of
 * a sorted array; know what floorEntry, ceilingEntry, headMap and tailMap give you and their complexity.
 */
public final class IntervalSet {

    public record Interval(int start, int end) {
        public Interval {
            if (start >= end) throw new IllegalArgumentException("start must be < end: [" + start + "," + end + ")");
        }

        public int length() {
            return end - start;
        }
    }

    private final TreeMap<Integer, Integer> byStart = new TreeMap<>();

    /** Add {@code [start, end)}, merging with any interval it overlaps or touches. */
    public void add(int start, int end) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Remove {@code [start, end)} from the covered set, trimming or splitting as needed. */
    public void remove(int start, int end) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Is the single point covered? */
    public boolean contains(int point) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Is every point of {@code [start, end)} covered by one interval? */
    public boolean covers(int start, int end) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Does any covered point fall inside {@code [start, end)}? */
    public boolean intersects(int start, int end) {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Disjoint intervals in ascending order. */
    public List<Interval> intervals() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    /** Sum of the lengths of all intervals. */
    public long totalCovered() {
        // TODO
        throw new UnsupportedOperationException("TODO");
    }

    public int size() {
        return byStart.size();
    }
}
