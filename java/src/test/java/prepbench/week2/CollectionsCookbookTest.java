package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class CollectionsCookbookTest {

    @Test
    void groupByKeepsFirstAppearanceOrder() {
        Map<Integer, List<String>> byLength = CollectionsCookbook.groupBy(List.of("bb", "a", "cc", "d", "eee"), String::length);
        assertEquals(List.of(2, 1, 3), new ArrayList<>(byLength.keySet()));
        assertEquals(List.of("bb", "cc"), byLength.get(2));
        assertEquals(List.of("a", "d"), byLength.get(1));
        assertEquals(List.of("eee"), byLength.get(3));
        assertEquals(Map.of(), CollectionsCookbook.groupBy(List.of(), String::length));
        assertThrows(UnsupportedOperationException.class, () -> byLength.put(9, List.of()));
        assertThrows(UnsupportedOperationException.class, () -> byLength.get(2).add("x"));
    }

    @Test
    void topKByFrequencyBreaksTiesByFirstAppearance() {
        List<String> items = List.of("b", "a", "c", "a", "b", "c", "a", "d");
        assertEquals(List.of("a", "b", "c"), CollectionsCookbook.topKByFrequency(items, 3));
        assertEquals(List.of("a"), CollectionsCookbook.topKByFrequency(items, 1));
        assertEquals(List.of("a", "b", "c", "d"), CollectionsCookbook.topKByFrequency(items, 10));
        assertEquals(List.of(), CollectionsCookbook.topKByFrequency(items, 0));
        assertEquals(List.of("z", "y"), CollectionsCookbook.topKByFrequency(List.of("z", "y", "x"), 2), "all tied: input order");
    }

    @Test
    void dedupeKeepsFirstOccurrence() {
        assertEquals(List.of(3, 1, 2), CollectionsCookbook.dedupe(List.of(3, 1, 3, 2, 1, 3)));
        assertEquals(List.of(), CollectionsCookbook.dedupe(List.of()));
        List<Integer> input = new ArrayList<>(List.of(1, 1));
        CollectionsCookbook.dedupe(input);
        assertEquals(List.of(1, 1), input, "input untouched");
    }

    @Test
    void flattenOneLevel() {
        assertEquals(List.of(1, 2, 3, 4), CollectionsCookbook.flatten(List.of(List.of(1, 2), List.of(), List.of(3), List.of(4))));
        assertEquals(List.of(), CollectionsCookbook.flatten(List.of()));
        List<Number> mixed = CollectionsCookbook.flatten(List.of(List.of(1), List.of(2.5)));
        assertEquals(List.of(1, 2.5), mixed);
    }

    @Test
    void partitionAlwaysHasBothKeys() {
        Map<Boolean, List<Integer>> parts = CollectionsCookbook.partition(List.of(1, 2, 3, 4, 5), n -> n % 2 == 0);
        assertEquals(List.of(2, 4), parts.get(true));
        assertEquals(List.of(1, 3, 5), parts.get(false));
        Map<Boolean, List<Integer>> none = CollectionsCookbook.partition(List.of(1, 3), n -> n % 2 == 0);
        assertEquals(List.of(), none.get(true));
        assertEquals(List.of(1, 3), none.get(false));
        assertEquals(2, none.size());
    }

    @Test
    void mergeSortedIsLinearAndStable() {
        assertEquals(List.of(1, 2, 3, 4, 5, 6), CollectionsCookbook.mergeSorted(List.of(1, 3, 5), List.of(2, 4, 6)));
        assertEquals(List.of(1, 2, 3), CollectionsCookbook.mergeSorted(List.of(), List.of(1, 2, 3)));
        assertEquals(List.of(1, 2, 3), CollectionsCookbook.mergeSorted(List.of(1, 2, 3), List.of()));
        assertEquals(List.of(1, 1, 2, 2, 9), CollectionsCookbook.mergeSorted(List.of(1, 2, 9), List.of(1, 2)));
        // stability: equal-by-compareTo elements from a come before those from b
        record P(int key, String src) implements Comparable<P> {
            public int compareTo(P o) { return Integer.compare(key, o.key); }
        }
        List<P> merged = CollectionsCookbook.mergeSorted(List.of(new P(1, "a"), new P(2, "a")), List.of(new P(1, "b"), new P(2, "b")));
        assertEquals(List.of("a", "b", "a", "b"), merged.stream().map(P::src).toList());
    }

    @Test
    void intersectionAndDifferencePreserveLeftOrderAndDedupe() {
        List<Integer> a = List.of(5, 1, 3, 1, 5, 7);
        List<Integer> b = List.of(1, 5, 9);
        assertEquals(List.of(5, 1), CollectionsCookbook.intersection(a, b));
        assertEquals(List.of(3, 7), CollectionsCookbook.difference(a, b));
        assertEquals(List.of(), CollectionsCookbook.intersection(a, List.of()));
        assertEquals(List.of(5, 1, 3, 7), CollectionsCookbook.difference(a, List.of()));
        assertEquals(List.of(1, 5, 9), CollectionsCookbook.difference(b, List.of()), "not symmetric");
    }

    @Test
    void invertGroupsKeysByValue() {
        Map<String, Integer> ages = new LinkedHashMap<>();
        ages.put("ann", 30);
        ages.put("bob", 25);
        ages.put("cid", 30);
        Map<Integer, List<String>> byAge = CollectionsCookbook.invert(ages);
        assertEquals(List.of(30, 25), new ArrayList<>(byAge.keySet()));
        assertEquals(List.of("ann", "cid"), byAge.get(30));
        assertEquals(List.of("bob"), byAge.get(25));
        assertEquals(Map.of(), CollectionsCookbook.invert(Map.of()));
    }

    @Test
    void slidingWindowMax() {
        assertArrayEquals(new int[] {3, 3, 5, 5, 6, 7}, CollectionsCookbook.slidingWindowMax(new int[] {1, 3, -1, -3, 5, 3, 6, 7}, 3));
        assertArrayEquals(new int[] {1, 3, -1, -3}, CollectionsCookbook.slidingWindowMax(new int[] {1, 3, -1, -3}, 1));
        assertArrayEquals(new int[] {9}, CollectionsCookbook.slidingWindowMax(new int[] {4, 9, 2}, 3));
        assertArrayEquals(new int[] {5, 4, 3}, CollectionsCookbook.slidingWindowMax(new int[] {5, 4, 3, 2}, 2), "decreasing input");
        assertArrayEquals(new int[] {2, 2, 2}, CollectionsCookbook.slidingWindowMax(new int[] {2, 2, 2, 2}, 2), "duplicates");
        assertThrows(IllegalArgumentException.class, () -> CollectionsCookbook.slidingWindowMax(new int[] {1}, 0));
        assertThrows(IllegalArgumentException.class, () -> CollectionsCookbook.slidingWindowMax(new int[] {1}, 2));
    }

    @Test
    void slidingWindowMaxIsLinearEnoughForALargeInput() {
        int n = 200_000;
        int[] nums = new int[n];
        for (int i = 0; i < n; i++) nums[i] = (i * 7919) % 10_007;
        int[] out = CollectionsCookbook.slidingWindowMax(nums, 5_000);
        assertEquals(n - 5_000 + 1, out.length);
        int[] expectedHead = Arrays.copyOfRange(nums, 0, 5_000);
        assertEquals(Arrays.stream(expectedHead).max().getAsInt(), out[0]);
    }

    @Test
    void mostCommon() {
        assertEquals(Optional.of("b"), CollectionsCookbook.mostCommon(List.of("a", "b", "b", "a", "b")));
        assertEquals(Optional.of("x"), CollectionsCookbook.mostCommon(List.of("x", "y")), "tie: first appearance");
        assertEquals(Optional.empty(), CollectionsCookbook.mostCommon(List.of()));
    }

    @Test
    void chunk() {
        assertEquals(List.of(List.of(1, 2), List.of(3, 4), List.of(5)), CollectionsCookbook.chunk(List.of(1, 2, 3, 4, 5), 2));
        assertEquals(List.of(List.of(1, 2, 3)), CollectionsCookbook.chunk(List.of(1, 2, 3), 3));
        assertEquals(List.of(List.of(1, 2, 3)), CollectionsCookbook.chunk(List.of(1, 2, 3), 10));
        assertEquals(List.of(), CollectionsCookbook.chunk(List.of(), 3));
        assertThrows(IllegalArgumentException.class, () -> CollectionsCookbook.chunk(List.of(1), 0));
    }

    @Test
    void join() {
        assertEquals("1, 2, 3", CollectionsCookbook.join(List.of(1, 2, 3), ", "));
        assertEquals("a", CollectionsCookbook.join(List.of("a"), "-"));
        assertEquals("", CollectionsCookbook.join(List.of(), "-"));
        assertEquals("a|null|b", CollectionsCookbook.join(Arrays.asList("a", null, "b"), "|"));
    }
}
