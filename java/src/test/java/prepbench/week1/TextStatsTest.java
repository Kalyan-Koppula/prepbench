package prepbench.week1;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class TextStatsTest {

    private static final String TEXT = "The quick brown fox. The lazy dog! the FOX, the dog? A noon level kayak; racecar";

    @Test
    void wordsSplitOnAnythingThatIsNotLetterOrDigitAndLowercase() {
        assertEquals(List.of("hello", "world", "héllo"), TextStats.words("Hello, world! héllo"));
        assertEquals(List.of("v2", "beta", "3"), TextStats.words("  v2--beta_3 "));
        assertEquals(List.of(), TextStats.words(""));
        assertEquals(List.of(), TextStats.words(" ... !!! "));
    }

    @Test
    void wordsHandleSupplementaryCharacters() {
        // Mathematical bold capital A (U+1D400) is a letter outside the BMP: two chars, one code point.
        String bold = new String(Character.toChars(0x1D400));
        assertEquals(List.of("a" + bold, "b"), TextStats.words("a" + bold + " 😀 b"));
    }

    @Test
    void wordFrequencyCountsCaseInsensitively() {
        Map<String, Long> freq = TextStats.wordFrequency(TEXT);
        assertEquals(4L, freq.get("the"));
        assertEquals(2L, freq.get("fox"));
        assertEquals(2L, freq.get("dog"));
        assertEquals(1L, freq.get("racecar"));
        assertEquals(11, freq.size());
        assertEquals(Map.of(), TextStats.wordFrequency("---"));
    }

    @Test
    void topKOrdersByCountThenAlphabetically() {
        assertEquals(List.of("the", "dog", "fox"), TextStats.topK(TEXT, 3));
        assertEquals(List.of("the"), TextStats.topK(TEXT, 1));
        assertEquals(List.of(), TextStats.topK(TEXT, 0));
        assertEquals(11, TextStats.topK(TEXT, 100).size());
        assertEquals(List.of("a", "b", "c"), TextStats.topK("c b a", 3));
    }

    @Test
    void isPalindromeIsExactAndCodePointAware() {
        assertTrue(TextStats.isPalindrome(""));
        assertTrue(TextStats.isPalindrome("x"));
        assertTrue(TextStats.isPalindrome("noon"));
        assertTrue(TextStats.isPalindrome("racecar"));
        assertFalse(TextStats.isPalindrome("Noon"), "case-sensitive by contract");
        assertFalse(TextStats.isPalindrome("ab"));
        assertTrue(TextStats.isPalindrome("a😀a"));
        assertFalse(TextStats.isPalindrome("😀a"), "surrogate pairs must not be compared half by half");
        assertTrue(TextStats.isPalindrome("😀a😀"));
    }

    @Test
    void longestPalindromicWordPrefersLengthThenFirstAppearance() {
        assertEquals(Optional.of("racecar"), TextStats.longestPalindromicWord(TEXT));
        assertEquals(Optional.of("level"), TextStats.longestPalindromicWord("a noon level kayak civic"));
        assertEquals(Optional.of("noon"), TextStats.longestPalindromicWord("a noon"), "single letters do not count");
        assertEquals(Optional.of("anna"), TextStats.longestPalindromicWord("Anna met Otto"), "lowercased before checking");
        assertEquals(Optional.empty(), TextStats.longestPalindromicWord("no palindromes here"));
        assertEquals(Optional.empty(), TextStats.longestPalindromicWord("a b c"));
    }

    @Test
    void reverseKeepsSurrogatePairsIntact() {
        assertEquals("", TextStats.reverse(""));
        assertEquals("cba", TextStats.reverse("abc"));
        assertEquals("b😀a", TextStats.reverse("a😀b"));
        assertEquals("😀👍", TextStats.reverse("👍😀"));
        String original = "x😀";
        TextStats.reverse(original);
        assertEquals("x😀", original, "Strings are immutable; reverse must return a new one");
    }

    @Test
    void groupAnagramsKeepsFirstAppearanceOrderAndCasing() {
        List<List<String>> groups = TextStats.groupAnagrams(List.of("eat", "tea", "tan", "ate", "nat", "bat"));
        assertEquals(List.of(List.of("eat", "tea", "ate"), List.of("tan", "nat"), List.of("bat")), groups);
    }

    @Test
    void groupAnagramsIsCaseInsensitiveAndHandlesEdges() {
        assertEquals(List.of(List.of("Listen", "Silent", "enlist")), TextStats.groupAnagrams(List.of("Listen", "Silent", "enlist")));
        assertEquals(List.of(), TextStats.groupAnagrams(List.of()));
        assertEquals(List.of(List.of(""), List.of("a")), TextStats.groupAnagrams(List.of("", "a")));
        assertEquals(List.of(List.of("aab"), List.of("abb")), TextStats.groupAnagrams(List.of("aab", "abb")),
                "letter counts matter, not just the letter set");
        assertEquals(List.of(List.of("😀a", "a😀")), TextStats.groupAnagrams(List.of("😀a", "a😀")));
    }
}
