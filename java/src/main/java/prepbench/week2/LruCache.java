package prepbench.week2;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * An LRU cache, twice. {@link WithLinkedHashMap} leans on {@code LinkedHashMap} in access order and
 * {@code removeEldestEntry}; {@link Manual} does what LinkedHashMap does internally: a {@code HashMap} from
 * key to node plus a hand-rolled doubly linked list with sentinel head/tail, so that get/put/remove are O(1).
 * <p>
 * Constraints: {@code get} and {@code put} (including updating an existing key) make the key most recently
 * used; {@code containsKey} does not. Null keys and values throw {@link NullPointerException}; capacity
 * below 1 throws {@link IllegalArgumentException}. {@code keysLruFirst} lists keys least-recent first.
 * <p>
 * Interview angle: the single most asked design question; be ready for "now do it without LinkedHashMap",
 * why access-order iteration is O(1) per step, and what changes for thread safety.
 */
public interface LruCache<K, V> {

    /** The value, or null when absent. A hit makes the key most recently used. */
    V get(K key);

    /** Insert or update; evicts the least recently used entry when over capacity. */
    void put(K key, V value);

    /** Does not affect recency. */
    boolean containsKey(K key);

    /** Removes and returns the value, or null when absent. */
    V remove(K key);

    int size();

    int capacity();

    /** Keys ordered from least to most recently used. */
    List<K> keysLruFirst();

    static <K, V> LruCache<K, V> withLinkedHashMap(int capacity) {
        return new WithLinkedHashMap<>(capacity);
    }

    static <K, V> LruCache<K, V> manual(int capacity) {
        return new Manual<>(capacity);
    }

    final class WithLinkedHashMap<K, V> implements LruCache<K, V> {
        private final int capacity;
        private final LinkedHashMap<K, V> map;

        public WithLinkedHashMap(int capacity) {
            // TODO validate, build the map in access order with removeEldestEntry
            this.capacity = capacity;
            this.map = new LinkedHashMap<>();
        }

        @Override
        public V get(K key) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public void put(K key, V value) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public boolean containsKey(K key) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public V remove(K key) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public int size() {
            return map.size();
        }

        @Override
        public int capacity() {
            return capacity;
        }

        @Override
        public List<K> keysLruFirst() {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }
    }

    final class Manual<K, V> implements LruCache<K, V> {
        private static final class Node<K, V> {
            K key;
            V value;
            Node<K, V> prev;
            Node<K, V> next;
        }

        private final int capacity;
        private final Map<K, Node<K, V>> index = new HashMap<>();
        private final Node<K, V> head = new Node<>(); // sentinel: head.next is the LRU entry
        private final Node<K, V> tail = new Node<>(); // sentinel: tail.prev is the MRU entry

        public Manual(int capacity) {
            // TODO validate, link the sentinels
            this.capacity = capacity;
        }

        @Override
        public V get(K key) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public void put(K key, V value) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public boolean containsKey(K key) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public V remove(K key) {
            // TODO
            throw new UnsupportedOperationException("TODO");
        }

        @Override
        public int size() {
            return index.size();
        }

        @Override
        public int capacity() {
            return capacity;
        }

        @Override
        public List<K> keysLruFirst() {
            // TODO walk the list from head
            throw new UnsupportedOperationException("TODO");
        }
    }
}
