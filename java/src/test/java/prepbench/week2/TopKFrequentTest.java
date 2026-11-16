package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.Random;
import org.junit.jupiter.api.Test;
import prepbench.week2.TopKFrequent.BalancedBrackets;

class TopKFrequentTest {

    @Test
    void topKOrdersByCountThenNaturalOrder() {
        List<String> words = List.of("b", "a", "c", "a", "b", "c", "a", "d", "d");
        // a=3, b=2, c=2, d=2
        assertEquals(List.of("a", "b", "c"), TopKFrequent.topK(words, 3));
        assertEquals(List.of("a"), TopKFrequent.topK(words, 1));
        assertEquals(List.of("a", "b"), TopKFrequent.topK(words, 2));
        assertEquals(List.of("a", "b", "c", "d"), TopKFrequent.topK(words, 4));
        assertEquals(List.of("a", "b", "c", "d"), TopKFrequent.topK(words, 50), "k larger than distinct count");
    }

    @Test
    void topKTieBreakIsIndependentOfInputOrder() {
        assertEquals(List.of(1, 2), TopKFrequent.topK(List.of(3, 2, 1), 2), "all tied: smallest elements win");
        assertEquals(List.of(1, 2), TopKFrequent.topK(List.of(1, 2, 3), 2));
        assertEquals(List.of(5, 1), TopKFrequent.topK(List.of(9, 5, 1, 5), 2));
    }

    @Test
    void topKEdgeCases() {
        assertEquals(List.of(), TopKFrequent.topK(List.<String>of(), 3));
        assertThrows(IllegalArgumentException.class, () -> TopKFrequent.topK(List.of(1), 0));
        assertThrows(UnsupportedOperationException.class, () -> TopKFrequent.topK(List.of(1, 2), 2).add(3));
    }

    @Test
    void topKAgreesWithAFullSortOnRandomData() {
        Random rnd = new Random(11);
        for (int round = 0; round < 50; round++) {
            List<Integer> data = new ArrayList<>();
            int n = rnd.nextInt(200);
            for (int i = 0; i < n; i++) data.add(rnd.nextInt(20));
            int k = 1 + rnd.nextInt(25);
            java.util.Map<Integer, Long> counts = new java.util.TreeMap<>();
            for (int d : data) counts.merge(d, 1L, Long::sum);
            List<Integer> expected = counts.entrySet().stream()
                    .sorted(java.util.Map.Entry.<Integer, Long>comparingByValue().reversed().thenComparing(java.util.Map.Entry::getKey))
                    .limit(k).map(java.util.Map.Entry::getKey).toList();
            assertEquals(expected, TopKFrequent.topK(data, k), "round " + round + " k=" + k);
        }
    }

    @Test
    void kthLargestCountsDuplicates() {
        assertEquals(5, TopKFrequent.kthLargest(new int[] {3, 2, 1, 5, 6, 4}, 2));
        assertEquals(4, TopKFrequent.kthLargest(new int[] {3, 2, 3, 1, 2, 4, 5, 5, 6}, 4));
        assertEquals(6, TopKFrequent.kthLargest(new int[] {3, 2, 3, 1, 2, 4, 5, 5, 6}, 1));
        assertEquals(1, TopKFrequent.kthLargest(new int[] {3, 2, 3, 1, 2, 4, 5, 5, 6}, 9));
        assertEquals(7, TopKFrequent.kthLargest(new int[] {7}, 1));
        assertEquals(Integer.MIN_VALUE, TopKFrequent.kthLargest(new int[] {Integer.MIN_VALUE, Integer.MAX_VALUE}, 2));
        assertThrows(IllegalArgumentException.class, () -> TopKFrequent.kthLargest(new int[] {1, 2}, 3));
        assertThrows(IllegalArgumentException.class, () -> TopKFrequent.kthLargest(new int[] {1, 2}, 0));
    }

    @Test
    void mergeSortedLists() {
        assertEquals(List.of(1, 1, 2, 3, 4, 4, 5, 6),
                TopKFrequent.mergeSorted(List.of(List.of(1, 4, 5), List.of(1, 3, 4), List.of(2, 6))));
        assertEquals(List.of(), TopKFrequent.mergeSorted(List.of()));
        assertEquals(List.of(), TopKFrequent.mergeSorted(List.of(List.of(), List.of())));
        assertEquals(List.of(1, 2, 3), TopKFrequent.mergeSorted(List.of(List.of(), List.of(1, 2, 3), List.of())));
        assertEquals(List.of(-3, -2, -1, 0), TopKFrequent.mergeSorted(List.of(List.of(0), List.of(-1), List.of(-2), List.of(-3))));
    }

    @Test
    void balancedBracketsHappyAndUnhappyPaths() {
        assertTrue(BalancedBrackets.isBalanced(""));
        assertTrue(BalancedBrackets.isBalanced("()"));
        assertTrue(BalancedBrackets.isBalanced("([{}])"));
        assertTrue(BalancedBrackets.isBalanced("a(b)[c]{d}e"));
        assertTrue(BalancedBrackets.isBalanced("(a[b]c){d}"));
        assertFalse(BalancedBrackets.isBalanced("("));
        assertFalse(BalancedBrackets.isBalanced(")"));
        assertFalse(BalancedBrackets.isBalanced("(]"));
        assertFalse(BalancedBrackets.isBalanced("([)]"), "interleaved is not nested");
        assertFalse(BalancedBrackets.isBalanced("(()"));
        assertFalse(BalancedBrackets.isBalanced("())"));
    }

    @Test
    void firstUnbalancedIndexPointsAtTheCulprit() {
        assertEquals(-1, BalancedBrackets.firstUnbalancedIndex("{[()]}"));
        assertEquals(0, BalancedBrackets.firstUnbalancedIndex(")"));
        assertEquals(2, BalancedBrackets.firstUnbalancedIndex("())"));
        assertEquals(2, BalancedBrackets.firstUnbalancedIndex("([)]"), "')' closes '[' which is wrong");
        assertEquals(0, BalancedBrackets.firstUnbalancedIndex("("));
        assertEquals(1, BalancedBrackets.firstUnbalancedIndex("(("), "the innermost pending opener");
    }

    @Test
    void firstUnbalancedIndexMismatchReportsTheCloser() {
        // "ab[(c]": ']' at index 5 tries to close '(' at index 3 -> the closer is the culprit.
        assertEquals(5, BalancedBrackets.firstUnbalancedIndex("ab[(c]"));
        // "[(])": ']' at index 2 tries to close '(' at index 1.
        assertEquals(2, BalancedBrackets.firstUnbalancedIndex("[(])"));
    }

    @Test
    void firstUnbalancedIndexPendingOpenerIsTheLatestOne() {
        // "(a(b)": the inner pair closes, the outer '(' at 0 is left pending.
        assertEquals(0, BalancedBrackets.firstUnbalancedIndex("(a(b)"));
        // "((": both pending, the latest (index 1) is reported.
        assertEquals(1, BalancedBrackets.firstUnbalancedIndex("(("));
    }
}
