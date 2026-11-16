package prepbench.week2;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Comparator;
import java.util.Deque;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.PriorityQueue;

/**
 * Heap and stack katas.
 */
public final class TopKFrequent {

    private TopKFrequent() {}

    public static <T extends Comparable<? super T>> List<T> topK(Collection<T> items, int k) {
        if (k < 1) throw new IllegalArgumentException("k must be >= 1");
        Map<T, Integer> counts = new HashMap<>();
        for (T item : items) counts.merge(item, 1, Integer::sum);

        // Min-heap on count; among equal counts the LARGER element sits on top so it is evicted first,
        // which leaves the smaller element in the result, i.e. natural order among ties.
        Comparator<Map.Entry<T, Integer>> evictionOrder = Map.Entry.<T, Integer>comparingByValue()
                .thenComparing(Map.Entry::getKey, Comparator.reverseOrder());
        PriorityQueue<Map.Entry<T, Integer>> heap = new PriorityQueue<>(evictionOrder);
        for (Map.Entry<T, Integer> e : counts.entrySet()) {
            heap.offer(e);
            if (heap.size() > k) heap.poll();
        }
        List<T> result = new ArrayList<>(heap.size());
        while (!heap.isEmpty()) result.add(heap.poll().getKey()); // least frequent first...
        Collections.reverse(result);                                // ...so reverse
        return List.copyOf(result);
    }

    public static int kthLargest(int[] nums, int k) {
        if (k < 1 || k > nums.length) throw new IllegalArgumentException("k must be in 1.." + nums.length);
        PriorityQueue<Integer> heap = new PriorityQueue<>(); // min-heap holding the k largest seen so far
        for (int n : nums) {
            heap.offer(n);
            if (heap.size() > k) heap.poll();
        }
        return heap.peek();
    }

    public static List<Integer> mergeSorted(List<List<Integer>> lists) {
        record Head(int value, int list, int index) {}
        PriorityQueue<Head> heap = new PriorityQueue<>(
                Comparator.comparingInt(Head::value).thenComparingInt(Head::list));
        for (int i = 0; i < lists.size(); i++) {
            if (!lists.get(i).isEmpty()) heap.offer(new Head(lists.get(i).get(0), i, 0));
        }
        List<Integer> out = new ArrayList<>();
        while (!heap.isEmpty()) {
            Head h = heap.poll();
            out.add(h.value());
            List<Integer> src = lists.get(h.list());
            if (h.index() + 1 < src.size()) heap.offer(new Head(src.get(h.index() + 1), h.list(), h.index() + 1));
        }
        return List.copyOf(out);
    }

    public static final class BalancedBrackets {
        private BalancedBrackets() {}

        public static boolean isBalanced(String s) {
            return firstUnbalancedIndex(s) == -1;
        }

        public static int firstUnbalancedIndex(String s) {
            Deque<Integer> openers = new ArrayDeque<>(); // indices, so we can report where it went wrong
            for (int i = 0; i < s.length(); i++) {
                char c = s.charAt(i);
                switch (c) {
                    case '(', '[', '{' -> openers.push(i);
                    case ')', ']', '}' -> {
                        if (openers.isEmpty() || !matches(s.charAt(openers.pop()), c)) return i;
                    }
                    default -> { }
                }
            }
            return openers.isEmpty() ? -1 : openers.peek();
        }

        private static boolean matches(char open, char close) {
            return (open == '(' && close == ')') || (open == '[' && close == ']') || (open == '{' && close == '}');
        }
    }
}
