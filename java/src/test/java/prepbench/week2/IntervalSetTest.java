package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;
import prepbench.week2.IntervalSet.Interval;

class IntervalSetTest {

    private static List<Interval> ivs(int... bounds) {
        List<Interval> out = new ArrayList<>();
        for (int i = 0; i < bounds.length; i += 2) out.add(new Interval(bounds[i], bounds[i + 1]));
        return out;
    }

    @Test
    void emptySet() {
        IntervalSet set = new IntervalSet();
        assertEquals(List.of(), set.intervals());
        assertEquals(0, set.totalCovered());
        assertEquals(0, set.size());
        assertFalse(set.contains(0));
        assertFalse(set.covers(0, 1));
        assertFalse(set.intersects(0, 1));
    }

    @Test
    void addDisjointIntervalsKeepsThemSorted() {
        IntervalSet set = new IntervalSet();
        set.add(10, 20);
        set.add(1, 5);
        set.add(30, 31);
        assertEquals(ivs(1, 5, 10, 20, 30, 31), set.intervals());
        assertEquals(4 + 10 + 1, set.totalCovered());
        assertEquals(3, set.size());
    }

    @Test
    void addMergesOverlappingAndTouchingIntervals() {
        IntervalSet set = new IntervalSet();
        set.add(1, 3);
        set.add(3, 5);
        assertEquals(ivs(1, 5), set.intervals(), "touching intervals merge");
        set.add(4, 8);
        assertEquals(ivs(1, 8), set.intervals(), "overlap on the right");
        set.add(0, 2);
        assertEquals(ivs(0, 8), set.intervals(), "overlap on the left");
        set.add(2, 3);
        assertEquals(ivs(0, 8), set.intervals(), "fully inside: no change");
        set.add(-5, 20);
        assertEquals(ivs(-5, 20), set.intervals(), "fully covering");
    }

    @Test
    void addBridgesSeveralIntervalsAtOnce() {
        IntervalSet set = new IntervalSet();
        set.add(1, 2);
        set.add(4, 5);
        set.add(7, 8);
        set.add(10, 11);
        set.add(2, 10);
        assertEquals(ivs(1, 11), set.intervals());
        assertEquals(10, set.totalCovered());
    }

    @Test
    void containsCoversAndIntersectsRespectHalfOpenBounds() {
        IntervalSet set = new IntervalSet();
        set.add(5, 10);
        assertTrue(set.contains(5));
        assertTrue(set.contains(9));
        assertFalse(set.contains(10), "end is exclusive");
        assertFalse(set.contains(4));

        assertTrue(set.covers(5, 10));
        assertTrue(set.covers(6, 8));
        assertFalse(set.covers(4, 6));
        assertFalse(set.covers(9, 11));
        assertFalse(set.covers(0, 20));

        assertTrue(set.intersects(0, 6));
        assertTrue(set.intersects(9, 20));
        assertTrue(set.intersects(0, 20));
        assertFalse(set.intersects(0, 5), "[0,5) stops right before 5");
        assertFalse(set.intersects(10, 12), "starts at the exclusive end");
    }

    @Test
    void coversNeedsASingleIntervalNotAGapFreePair() {
        IntervalSet set = new IntervalSet();
        set.add(1, 3);
        set.add(4, 6);
        assertFalse(set.covers(1, 6));
        assertFalse(set.covers(2, 5));
        assertTrue(set.intersects(2, 5));
        set.add(3, 4);
        assertTrue(set.covers(1, 6));
    }

    @Test
    void removeTrimsAndSplits() {
        IntervalSet set = new IntervalSet();
        set.add(0, 10);
        set.remove(3, 5);
        assertEquals(ivs(0, 3, 5, 10), set.intervals(), "split in the middle");
        set.remove(0, 1);
        assertEquals(ivs(1, 3, 5, 10), set.intervals(), "trim the left edge");
        set.remove(9, 20);
        assertEquals(ivs(1, 3, 5, 9), set.intervals(), "trim the right edge");
        set.remove(2, 6);
        assertEquals(ivs(1, 2, 6, 9), set.intervals(), "spans two intervals");
        set.remove(-100, 100);
        assertEquals(List.of(), set.intervals());
        set.remove(0, 1);
        assertEquals(List.of(), set.intervals(), "removing from empty is a no-op");
    }

    @Test
    void removeExactlyOneIntervalLeavesNeighboursAlone() {
        IntervalSet set = new IntervalSet();
        set.add(1, 2);
        set.add(3, 4);
        set.add(5, 6);
        set.remove(3, 4);
        assertEquals(ivs(1, 2, 5, 6), set.intervals());
        set.remove(2, 3);
        assertEquals(ivs(1, 2, 5, 6), set.intervals(), "a gap stays a gap");
    }

    @Test
    void invalidBoundsAreRejected() {
        IntervalSet set = new IntervalSet();
        assertThrows(IllegalArgumentException.class, () -> set.add(5, 5));
        assertThrows(IllegalArgumentException.class, () -> set.add(6, 5));
        assertThrows(IllegalArgumentException.class, () -> set.remove(1, 1));
        assertThrows(IllegalArgumentException.class, () -> set.covers(2, 2));
        assertThrows(IllegalArgumentException.class, () -> new Interval(3, 3));
        assertEquals(0, set.size());
    }

    @Test
    void matchesABitSetOracleOnARandomWorkload() {
        IntervalSet set = new IntervalSet();
        boolean[] oracle = new boolean[200];
        Random rnd = new Random(7);
        for (int step = 0; step < 2_000; step++) {
            int a = rnd.nextInt(199);
            int b = a + 1 + rnd.nextInt(199 - a);
            if (rnd.nextInt(3) == 0) {
                set.remove(a, b);
                for (int i = a; i < b; i++) oracle[i] = false;
            } else {
                set.add(a, b);
                for (int i = a; i < b; i++) oracle[i] = true;
            }
            List<Interval> expected = new ArrayList<>();
            long covered = 0;
            for (int i = 0; i < oracle.length; ) {
                if (!oracle[i]) { i++; continue; }
                int start = i;
                while (i < oracle.length && oracle[i]) i++;
                expected.add(new Interval(start, i));
                covered += i - start;
            }
            assertEquals(expected, set.intervals(), "after step " + step);
            assertEquals(covered, set.totalCovered());
            int p = rnd.nextInt(200);
            assertEquals(oracle[p], set.contains(p));
        }
    }
}
