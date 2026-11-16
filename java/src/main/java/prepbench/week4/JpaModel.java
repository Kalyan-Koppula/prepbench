package prepbench.week4;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * JPA model for a bookmarks service, mapped onto the given Flyway migration
 * {@code src/main/resources/db/migration/week4/V1__init.sql} (tables {@code users}, {@code bookmarks},
 * {@code tags}, {@code bookmark_tags}). The test runs Hibernate with {@code ddl-auto=validate}, so every column
 * name, nullability and length must match the SQL.
 *
 * <p>Build: {@code @Entity}/{@code @Table}/{@code @Id @GeneratedValue(IDENTITY)}/{@code @Column} on all three
 * classes; {@link Bookmark#owner} is a lazy, non-optional {@code @ManyToOne} on {@code owner_id};
 * {@link User#bookmarks} is the inverse {@code @OneToMany(mappedBy)}; {@link Bookmark#tags} is a
 * {@code @ManyToMany} through {@code bookmark_tags}. Implement {@code equals}/{@code hashCode} so entities
 * survive persist and {@code Set} membership: {@link User}/{@link Bookmark} compare by id only when both ids are
 * non-null and keep a constant hash; {@link Tag} compares by its natural key {@code name}.
 *
 * <p>Interview angle: why id-based equals breaks in a HashSet before persist, why lazy many-to-one is the
 * default you want, owning vs inverse side, and why you write migrations instead of {@code ddl-auto=update}.
 */
public final class JpaModel {

  private JpaModel() {}

  // TODO: @Entity(name = "User") @Table(name = "users") -- nested classes need an explicit entity name,
  // otherwise Hibernate registers them as JpaModel$User and JPQL cannot say 'from User'.
  public static class User {
    private Long id;
    private String email;
    private Instant createdAt = Instant.now();
    private List<Bookmark> bookmarks = new ArrayList<>();

    protected User() {}

    public User(String email) {
      this.email = email;
    }

    public Long getId() {
      return id;
    }

    public String getEmail() {
      return email;
    }

    public Instant getCreatedAt() {
      return createdAt;
    }

    public List<Bookmark> getBookmarks() {
      return bookmarks;
    }

    // TODO: equals/hashCode
  }

  // TODO: @Entity(name = "Bookmark") @Table(name = "bookmarks")
  public static class Bookmark {
    private Long id;
    private User owner;
    private String url;
    private String title;
    private Instant createdAt = Instant.now();
    private Set<Tag> tags = new HashSet<>();

    protected Bookmark() {}

    public Bookmark(User owner, String url, String title) {
      this.owner = owner;
      this.url = url;
      this.title = title;
      owner.getBookmarks().add(this);
    }

    public Long getId() {
      return id;
    }

    public User getOwner() {
      return owner;
    }

    public String getUrl() {
      return url;
    }

    public String getTitle() {
      return title;
    }

    public Instant getCreatedAt() {
      return createdAt;
    }

    public Set<Tag> getTags() {
      return tags;
    }

    public void tag(Tag tag) {
      tags.add(tag);
    }

    // TODO: equals/hashCode
  }

  // TODO: @Entity(name = "Tag") @Table(name = "tags")
  public static class Tag {
    private Long id;
    private String name;

    protected Tag() {}

    public Tag(String name) {
      this.name = name;
    }

    public Long getId() {
      return id;
    }

    public String getName() {
      return name;
    }

    // TODO: equals/hashCode by name
  }
}
