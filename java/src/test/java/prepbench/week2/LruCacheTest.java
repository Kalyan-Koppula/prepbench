package prepbench.week2;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.Random;
import java.util.function.IntFunction;
import java.util.stream.Stream;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.MethodSource;

class LruCacheTest {

    static Stream<Arguments> implementations() {
        return Stream.of(
                Arguments.of("linkedHashMap", (IntFunction<LruCache<String, Integer>>) LruCache::withLinkedHashMap),
                Arguments.of("manual", (IntFunction<LruCache<String, Integer>>) LruCache::manual));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void putAndGet(String name, IntFunction<LruCache<String, Integer>> factory) {
        LruCache<String, Integer> cache = factory.apply(2);
        assertNull(cache.get("a"));
        cache.put("a", 1);
        cache.put("b", 2);
        assertEquals(1, cache.get("a"));
        assertEquals(2, cache.get("b"));
        assertEquals(2, cache.size());
        assertEquals(2, cache.capacity());
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void evictsLeastRecentlyUsedOnOverflow(String name, IntFunction<LruCache<String, Integer>> factory) {
        LruCache<String, Integer> cache = factory.apply(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("c", 3); // evicts a
        assertNull(cache.get("a"));
        assertEquals(2, cache.get("b"));
        assertEquals(3, cache.get("c"));
        assertEquals(2, cache.size());
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void getRefreshesRecency(String name, IntFunction<LruCache<String, Integer>> factory) {
        LruCache<String, Integer> cache = factory.apply(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.get("a");       // a is now most recent
        cache.put("c", 3);    // evicts b
        assertEquals(1, cache.get("a"));
        assertNull(cache.get("b"));
        assertEquals(3, cache.get("c"));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void updatingAnExistingKeyRefreshesRecencyAndKeepsSize(String name, IntFunction<LruCache<String, Integer>> factory) {
        LruCache<String, Integer> cache = factory.apply(2);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("a", 10);   // update, a most recent
        assertEquals(2, cache.size());
        cache.put("c", 3);    // evicts b
        assertEquals(List.of("a", "c"), cache.keysLruFirst());
        assertNull(cache.get("b"));
        assertEquals(10, cache.get("a"));
        assertEquals(List.of("c", "a"), cache.keysLruFirst(), "the get moved a to most recent");
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void containsKeyDoesNotTouchRecency(String name, IntFunction<LruCache<String, Integer>> factory) {
        LruCache<String, Integer> cache = factory.apply(2);
        cache.put("a", 1);
        cache.put("b", 2);
        assertTrue(cache.containsKey("a"));
        assertFalse(cache.containsKey("zzz"));
        cache.put("c", 3); // a is still the LRU, so it goes
        assertFalse(cache.containsKey("a"));
        assertTrue(cache.containsKey("b"));
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void keysLruFirstReflectsEveryOperation(String name, IntFunction<LruCache<String, Integer>> factory) {
        LruCache<String, Integer> cache = factory.apply(3);
        assertEquals(List.of(), cache.keysLruFirst());
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("c", 3);
        assertEquals(List.of("a", "b", "c"), cache.keysLruFirst());
        cache.get("a");
        assertEquals(List.of("b", "c", "a"), cache.keysLruFirst());
        cache.put("b", 20);
        assertEquals(List.of("c", "a", "b"), cache.keysLruFirst());
        cache.put("d", 4);
        assertEquals(List.of("a", "b", "d"), cache.keysLruFirst());
        cache.get("nope");
        assertEquals(List.of("a", "b", "d"), cache.keysLruFirst(), "a miss changes nothing");
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void removeWorksAtEveryPosition(String name, IntFunction<LruCache<String, Integer>> factory) {
        LruCache<String, Integer> cache = factory.apply(3);
        cache.put("a", 1);
        cache.put("b", 2);
        cache.put("c", 3);
        assertEquals(2, cache.remove("b"));           // middle
        assertEquals(List.of("a", "c"), cache.keysLruFirst());
        assertNull(cache.remove("b"));
        assertEquals(1, cache.remove("a"));           // head
        assertEquals(List.of("c"), cache.keysLruFirst());
        assertEquals(3, cache.remove("c"));           // tail / last
        assertEquals(List.of(), cache.keysLruFirst());
        assertEquals(0, cache.size());
        cache.put("x", 9);
        cache.put("y", 8);
        cache.put("z", 7);
        cache.put("w", 6);
        assertEquals(List.of("y", "z", "w"), cache.keysLruFirst(), "still evicts correctly after removals");
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void capacityOneAlwaysHoldsTheLastWrite(String name, IntFunction<LruCache<String, Integer>> factory) {
        LruCache<String, Integer> cache = factory.apply(1);
        cache.put("a", 1);
        cache.put("b", 2);
        assertNull(cache.get("a"));
        assertEquals(2, cache.get("b"));
        assertEquals(1, cache.size());
    }

    @ParameterizedTest(name = "{0}")
    @MethodSource("implementations")
    void rejectsNullsAndBadCapacity(String name, IntFunction<LruCache<String, Integer>> factory) {
        assertThrows(IllegalArgumentException.class, () -> factory.apply(0));
        assertThrows(IllegalArgumentException.class, () -> factory.apply(-5));
        LruCache<String, Integer> cache = factory.apply(2);
        assertThrows(NullPointerException.class, () -> cache.put(null, 1));
        assertThrows(NullPointerException.class, () -> cache.put("a", null));
        assertThrows(NullPointerException.class, () -> cache.get(null));
        assertEquals(0, cache.size());
    }

    @Test
    void bothImplementationsAgreeOnARandomWorkload() {
        LruCache<String, Integer> a = LruCache.withLinkedHashMap(5);
        LruCache<String, Integer> b = LruCache.manual(5);
        Random rnd = new Random(42);
        for (int i = 0; i < 5_000; i++) {
            String key = "k" + rnd.nextInt(12);
            switch (rnd.nextInt(4)) {
                case 0, 1 -> { a.put(key, i); b.put(key, i); }
                case 2 -> assertEquals(a.get(key), b.get(key), "get " + key + " at step " + i);
                default -> assertEquals(a.remove(key), b.remove(key), "remove " + key + " at step " + i);
            }
            assertEquals(a.keysLruFirst(), b.keysLruFirst(), "order diverged at step " + i);
            assertTrue(a.size() <= 5);
        }
    }
}
