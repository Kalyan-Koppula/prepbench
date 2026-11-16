package prepbench.week2;

import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Disjoint half-open integer intervals in a TreeMap keyed by start.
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

    private static void check(int start, int end) {
        if (start >= end) throw new IllegalArgumentException("start must be < end: [" + start + "," + end + ")");
    }

    public void add(int start, int end) {
        check(start, end);
        // An interval starting at or before us that reaches us (touching counts) extends our left edge.
        Map.Entry<Integer, Integer> left = byStart.floorEntry(start);
        if (left != null && left.getValue() >= start) {
            start = left.getKey();
            end = Math.max(end, left.getValue());
        }
        // Swallow every interval that starts inside (or touches) the merged range.
        for (Map.Entry<Integer, Integer> e; (e = byStart.ceilingEntry(start)) != null && e.getKey() <= end; ) {
            end = Math.max(end, e.getValue());
            byStart.remove(e.getKey());
        }
        byStart.put(start, end);
    }

    public void remove(int start, int end) {
        check(start, end);
        // Left neighbour overlapping us: keep its head, and its tail if it sticks out past `end`.
        Map.Entry<Integer, Integer> left = byStart.floorEntry(start);
        if (left != null && left.getValue() > start) {
            byStart.remove(left.getKey());
            if (left.getKey() < start) byStart.put(left.getKey(), start);
            if (left.getValue() > end) byStart.put(end, left.getValue());
        }
        // Intervals starting inside [start, end): drop them, keeping any tail past `end`.
        for (Map.Entry<Integer, Integer> e; (e = byStart.ceilingEntry(start)) != null && e.getKey() < end; ) {
            byStart.remove(e.getKey());
            if (e.getValue() > end) byStart.put(end, e.getValue());
        }
    }

    public boolean contains(int point) {
        Map.Entry<Integer, Integer> left = byStart.floorEntry(point);
        return left != null && left.getValue() > point;
    }

    public boolean covers(int start, int end) {
        check(start, end);
        Map.Entry<Integer, Integer> left = byStart.floorEntry(start);
        return left != null && left.getValue() >= end;
    }

    public boolean intersects(int start, int end) {
        check(start, end);
        Map.Entry<Integer, Integer> left = byStart.floorEntry(start);
        if (left != null && left.getValue() > start) return true;
        Map.Entry<Integer, Integer> right = byStart.ceilingEntry(start);
        return right != null && right.getKey() < end;
    }

    public List<Interval> intervals() {
        return byStart.entrySet().stream().map(e -> new Interval(e.getKey(), e.getValue())).toList();
    }

    public long totalCovered() {
        long total = 0;
        for (Map.Entry<Integer, Integer> e : byStart.entrySet()) total += (long) e.getValue() - e.getKey();
        return total;
    }

    public int size() {
        return byStart.size();
    }
}
