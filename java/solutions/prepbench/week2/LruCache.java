package prepbench.week2;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * An LRU cache, twice: on top of LinkedHashMap, and by hand with HashMap + doubly linked list.
 */
public interface LruCache<K, V> {

    V get(K key);

    void put(K key, V value);

    boolean containsKey(K key);

    V remove(K key);

    int size();

    int capacity();

    List<K> keysLruFirst();

    static <K, V> LruCache<K, V> withLinkedHashMap(int capacity) {
        return new WithLinkedHashMap<>(capacity);
    }

    static <K, V> LruCache<K, V> manual(int capacity) {
        return new Manual<>(capacity);
    }

    private static void checkCapacity(int capacity) {
        if (capacity < 1) throw new IllegalArgumentException("capacity must be >= 1, was " + capacity);
    }

    final class WithLinkedHashMap<K, V> implements LruCache<K, V> {
        private final int capacity;
        private final LinkedHashMap<K, V> map;

        public WithLinkedHashMap(int capacity) {
            checkCapacity(capacity);
            this.capacity = capacity;
            // accessOrder=true moves an entry to the end on get/put; removeEldestEntry runs after each put.
            this.map = new LinkedHashMap<>(16, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<K, V> eldest) {
                    return size() > WithLinkedHashMap.this.capacity;
                }
            };
        }

        @Override
        public V get(K key) {
            return map.get(Objects.requireNonNull(key));
        }

        @Override
        public void put(K key, V value) {
            map.put(Objects.requireNonNull(key), Objects.requireNonNull(value));
        }

        @Override
        public boolean containsKey(K key) {
            return map.containsKey(Objects.requireNonNull(key));
        }

        @Override
        public V remove(K key) {
            return map.remove(Objects.requireNonNull(key));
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
            return List.copyOf(map.keySet());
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
        private final Node<K, V> head = new Node<>();
        private final Node<K, V> tail = new Node<>();

        public Manual(int capacity) {
            checkCapacity(capacity);
            this.capacity = capacity;
            head.next = tail;
            tail.prev = head;
        }

        @Override
        public V get(K key) {
            Node<K, V> node = index.get(Objects.requireNonNull(key));
            if (node == null) return null;
            moveToTail(node);
            return node.value;
        }

        @Override
        public void put(K key, V value) {
            Objects.requireNonNull(key);
            Objects.requireNonNull(value);
            Node<K, V> node = index.get(key);
            if (node != null) {
                node.value = value;
                moveToTail(node);
                return;
            }
            node = new Node<>();
            node.key = key;
            node.value = value;
            index.put(key, node);
            linkBeforeTail(node);
            if (index.size() > capacity) {
                Node<K, V> lru = head.next;
                unlink(lru);
                index.remove(lru.key);
            }
        }

        @Override
        public boolean containsKey(K key) {
            return index.containsKey(Objects.requireNonNull(key));
        }

        @Override
        public V remove(K key) {
            Node<K, V> node = index.remove(Objects.requireNonNull(key));
            if (node == null) return null;
            unlink(node);
            return node.value;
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
            List<K> keys = new ArrayList<>(index.size());
            for (Node<K, V> n = head.next; n != tail; n = n.next) keys.add(n.key);
            return List.copyOf(keys);
        }

        private void moveToTail(Node<K, V> node) {
            unlink(node);
            linkBeforeTail(node);
        }

        private void unlink(Node<K, V> node) {
            node.prev.next = node.next;
            node.next.prev = node.prev;
        }

        private void linkBeforeTail(Node<K, V> node) {
            node.prev = tail.prev;
            node.next = tail;
            tail.prev.next = node;
            tail.prev = node;
        }
    }
}
