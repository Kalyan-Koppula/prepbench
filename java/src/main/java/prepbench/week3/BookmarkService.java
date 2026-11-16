package prepbench.week3;

import java.util.List;
import java.util.Optional;
import java.util.Set;

/** Given: the service {@link BookmarksController} delegates to. Mocked with {@code @MockitoBean} in the test. */
public interface BookmarkService {

  record Bookmark(long id, String url, String title, Set<String> tags) {}

  record PageResult<T>(List<T> items, int page, int size, long total) {}

  PageResult<Bookmark> list(int page, int size);

  Optional<Bookmark> find(long id);

  Bookmark create(String url, String title, Set<String> tags);

  Optional<Bookmark> update(long id, String url, String title, Set<String> tags);

  boolean delete(long id);

  class BookmarkNotFoundException extends RuntimeException {
    private final long id;

    public BookmarkNotFoundException(long id) {
      super("Bookmark " + id + " not found");
      this.id = id;
    }

    public long id() {
      return id;
    }
  }
}
