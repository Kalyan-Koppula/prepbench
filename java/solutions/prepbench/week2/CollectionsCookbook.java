package prepbench.week2;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.Deque;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.function.Predicate;
import java.util.stream.Collectors;

/**
 * Thirteen small collection operations interviewers ask you to write live.
 */
public final class CollectionsCookbook {

    private CollectionsCookbook() {}

    public static <T, K> Map<K, List<T>> groupBy(Collection<T> items, Function<? super T, ? extends K> key) {
        Map<K, List<T>> groups = new LinkedHashMap<>();
        for (T item : items) groups.computeIfAbsent(key.apply(item), k -> new ArrayList<>()).add(item);
        groups.replaceAll((k, v) -> List.copyOf(v));
        return Collections.unmodifiableMap(groups);
    }

    public static <T> List<T> topKByFrequency(Collection<T> items, int k) {
        // LinkedHashMap keeps first-appearance order, and sorted() is stable, so ties resolve themselves.
        Map<T, Long> counts = items.stream().collect(Collectors.groupingBy(Function.identity(), LinkedHashMap::new, Collectors.counting()));
        return counts.entrySet().stream()
                .sorted(Map.Entry.<T, Long>comparingByValue().reversed())
                .limit(Math.max(k, 0))
                .map(Map.Entry::getKey)
                .toList();
    }

    public static <T> List<T> dedupe(Collection<T> items) {
        return List.copyOf(new LinkedHashSet<>(items));
    }

    public static <T> List<T> flatten(List<? extends List<? extends T>> nested) {
        List<T> out = new ArrayList<>();
        for (List<? extends T> inner : nested) out.addAll(inner);
        return List.copyOf(out);
    }

    public static <T> Map<Boolean, List<T>> partition(Collection<T> items, Predicate<? super T> test) {
        Map<Boolean, List<T>> parts = items.stream().collect(Collectors.partitioningBy(test));
        return Map.of(true, List.copyOf(parts.get(true)), false, List.copyOf(parts.get(false)));
    }

    public static <T extends Comparable<? super T>> List<T> mergeSorted(List<T> a, List<T> b) {
        List<T> out = new ArrayList<>(a.size() + b.size());
        int i = 0;
        int j = 0;
        while (i < a.size() && j < b.size()) {
            // <= keeps a's element first on ties, which makes the merge stable.
            if (a.get(i).compareTo(b.get(j)) <= 0) out.add(a.get(i++));
            else out.add(b.get(j++));
        }
        out.addAll(a.subList(i, a.size()));
        out.addAll(b.subList(j, b.size()));
        return List.copyOf(out);
    }

    public static <T> List<T> intersection(Collection<T> a, Collection<T> b) {
        Set<T> inB = new HashSet<>(b);
        return a.stream().filter(inB::contains).distinct().toList();
    }

    public static <T> List<T> difference(Collection<T> a, Collection<T> b) {
        Set<T> inB = new HashSet<>(b);
        return a.stream().filter(x -> !inB.contains(x)).distinct().toList();
    }

    public static <K, V> Map<V, List<K>> invert(Map<K, V> map) {
        Map<V, List<K>> inverted = new LinkedHashMap<>();
        map.forEach((k, v) -> inverted.computeIfAbsent(v, x -> new ArrayList<>()).add(k));
        inverted.replaceAll((v, keys) -> List.copyOf(keys));
        return Collections.unmodifiableMap(inverted);
    }

    public static int[] slidingWindowMax(int[] nums, int k) {
        if (k < 1 || k > nums.length) throw new IllegalArgumentException("k must be in 1.." + nums.length);
        int[] out = new int[nums.length - k + 1];
        Deque<Integer> candidates = new ArrayDeque<>(); // indices, values decreasing from head to tail
        for (int i = 0; i < nums.length; i++) {
            if (!candidates.isEmpty() && candidates.peekFirst() <= i - k) candidates.pollFirst(); // left the window
            while (!candidates.isEmpty() && nums[candidates.peekLast()] <= nums[i]) candidates.pollLast(); // dominated
            candidates.addLast(i);
            if (i >= k - 1) out[i - k + 1] = nums[candidates.peekFirst()];
        }
        return out;
    }

    public static <T> Optional<T> mostCommon(Collection<T> items) {
        return topKByFrequency(items, 1).stream().findFirst();
    }

    public static <T> List<List<T>> chunk(List<T> items, int size) {
        if (size < 1) throw new IllegalArgumentException("size must be >= 1");
        List<List<T>> chunks = new ArrayList<>();
        for (int i = 0; i < items.size(); i += size) {
            chunks.add(List.copyOf(items.subList(i, Math.min(i + size, items.size()))));
        }
        return List.copyOf(chunks);
    }

    public static String join(Collection<?> items, String separator) {
        return items.stream().map(String::valueOf).collect(Collectors.joining(separator));
    }
}
