package prepbench.week1;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * String-processing kata, Unicode-safe: words are runs of letters/digits by code point, lowercased.
 */
public final class TextStats {

    private TextStats() {}

    public static List<String> words(String text) {
        List<String> words = new ArrayList<>();
        StringBuilder current = new StringBuilder();
        text.codePoints().forEach(cp -> {
            if (Character.isLetterOrDigit(cp)) {
                current.appendCodePoint(cp);
            } else if (!current.isEmpty()) {
                words.add(current.toString().toLowerCase(Locale.ROOT));
                current.setLength(0);
            }
        });
        if (!current.isEmpty()) words.add(current.toString().toLowerCase(Locale.ROOT));
        return words;
    }

    public static Map<String, Long> wordFrequency(String text) {
        return words(text).stream().collect(Collectors.groupingBy(Function.identity(), Collectors.counting()));
    }

    public static List<String> topK(String text, int k) {
        return wordFrequency(text).entrySet().stream()
                .sorted(Comparator.comparing(Map.Entry<String, Long>::getValue).reversed()
                        .thenComparing(Map.Entry::getKey))
                .limit(k)
                .map(Map.Entry::getKey)
                .toList();
    }

    public static boolean isPalindrome(String s) {
        int[] cps = s.codePoints().toArray();
        for (int i = 0, j = cps.length - 1; i < j; i++, j--) {
            if (cps[i] != cps[j]) return false;
        }
        return true;
    }

    public static Optional<String> longestPalindromicWord(String text) {
        Optional<String> best = Optional.empty();
        for (String w : words(text)) {
            int len = w.codePointCount(0, w.length());
            // Strict ">" keeps the first word among equal-length candidates.
            if (len >= 2 && isPalindrome(w) && len > best.map(b -> b.codePointCount(0, b.length())).orElse(0)) {
                best = Optional.of(w);
            }
        }
        return best;
    }

    public static String reverse(String s) {
        // StringBuilder.reverse keeps surrogate pairs intact; the explicit version shows the intent.
        StringBuilder sb = new StringBuilder(s.length());
        int[] cps = s.codePoints().toArray();
        for (int i = cps.length - 1; i >= 0; i--) sb.appendCodePoint(cps[i]);
        return sb.toString();
    }

    public static List<List<String>> groupAnagrams(List<String> words) {
        // LinkedHashMap keeps groups in first-appearance order; the key is the sorted code points.
        Map<String, List<String>> groups = new LinkedHashMap<>();
        for (String w : words) {
            String key = w.toLowerCase(Locale.ROOT).codePoints().sorted()
                    .collect(StringBuilder::new, StringBuilder::appendCodePoint, StringBuilder::append)
                    .toString();
            groups.computeIfAbsent(key, k -> new ArrayList<>()).add(w);
        }
        return groups.values().stream().map(List::copyOf).toList();
    }
}
