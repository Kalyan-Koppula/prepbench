package dev.prepbench.bookmarks.domain;

import dev.prepbench.bookmarks.persistence.BookmarkRepository;
import dev.prepbench.bookmarks.persistence.TagRepository;
import dev.prepbench.bookmarks.persistence.UserRepository;
import java.util.HashSet;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** All bookmark operations are scoped to the owner; another user's bookmark looks like it does not exist. */
@Service
@Transactional
public class BookmarkService {

  private final BookmarkRepository bookmarks;
  private final TagRepository tags;
  private final UserRepository users;

  public BookmarkService(BookmarkRepository bookmarks, TagRepository tags, UserRepository users) {
    this.bookmarks = bookmarks;
    this.tags = tags;
    this.users = users;
  }

  @Transactional(readOnly = true)
  public Page<Bookmark> list(long ownerId, String tag, Pageable pageable) {
    Page<Bookmark> page =
        tag == null || tag.isBlank()
            ? bookmarks.findByOwnerId(ownerId, pageable)
            : bookmarks.findByOwnerIdAndTag(ownerId, normalize(tag), pageable);
    page.forEach(b -> b.getTags().size()); // initialise tags inside the transaction (batch-fetched)
    return page;
  }

  @Transactional(readOnly = true)
  public Bookmark get(long ownerId, long id) {
    Bookmark bookmark = bookmarks.findByIdAndOwnerId(id, ownerId).orElseThrow(() -> new NotFoundException("Bookmark", id));
    bookmark.getTags().size();
    return bookmark;
  }

  public Bookmark create(long ownerId, String url, String title, Set<String> tagNames) {
    User owner = users.findById(ownerId).orElseThrow(() -> new NotFoundException("User", ownerId));
    Bookmark bookmark = new Bookmark(owner, url, title);
    bookmark.getTags().addAll(resolveTags(tagNames));
    return bookmarks.save(bookmark);
  }

  public Bookmark update(long ownerId, long id, String url, String title, Set<String> tagNames) {
    Bookmark bookmark = get(ownerId, id);
    bookmark.update(url, title, resolveTags(tagNames));
    return bookmark;
  }

  public void delete(long ownerId, long id) {
    bookmarks.delete(get(ownerId, id));
  }

  /** Reuses existing tags by name and creates the missing ones; names are trimmed and lower-cased. */
  private Set<Tag> resolveTags(Set<String> names) {
    Set<String> wanted = names == null ? Set.of() : names.stream().map(BookmarkService::normalize).collect(Collectors.toSet());
    Set<Tag> resolved = new HashSet<>(tags.findByNameIn(wanted));
    Set<String> existing = resolved.stream().map(Tag::getName).collect(Collectors.toSet());
    wanted.stream().filter(n -> !existing.contains(n)).forEach(n -> resolved.add(tags.save(new Tag(n))));
    return resolved;
  }

  private static String normalize(String tag) {
    return tag.trim().toLowerCase();
  }
}
