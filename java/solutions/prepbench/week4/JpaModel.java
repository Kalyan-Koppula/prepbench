package prepbench.week4;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.JoinTable;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Objects;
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

  @Entity(name = "User") // nested classes need an explicit entity name, or JPQL sees JpaModel$User
  @Table(name = "users")
  public static class User {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 120)
    private String email;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @OneToMany(mappedBy = "owner")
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

    @Override
    public boolean equals(Object o) {
      // Hibernate proxies are subclasses, so use instanceof rather than getClass().
      return this == o || (o instanceof User other && id != null && id.equals(other.getId()));
    }

    @Override
    public int hashCode() {
      // Constant per class: the id is assigned on persist, so a hash derived from it would change
      // while the entity sits in a HashSet.
      return User.class.hashCode();
    }
  }

  @Entity(name = "Bookmark")
  @Table(name = "bookmarks")
  public static class Bookmark {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id", nullable = false)
    private User owner;

    @Column(nullable = false, length = 2048)
    private String url;

    @Column(nullable = false, length = 200)
    private String title;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    @ManyToMany
    @JoinTable(
        name = "bookmark_tags",
        joinColumns = @JoinColumn(name = "bookmark_id"),
        inverseJoinColumns = @JoinColumn(name = "tag_id"))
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

    @Override
    public boolean equals(Object o) {
      return this == o || (o instanceof Bookmark other && id != null && id.equals(other.getId()));
    }

    @Override
    public int hashCode() {
      return Bookmark.class.hashCode();
    }
  }

  @Entity(name = "Tag")
  @Table(name = "tags")
  public static class Tag {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 40)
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

    @Override
    public boolean equals(Object o) {
      return this == o || (o instanceof Tag other && Objects.equals(name, other.getName()));
    }

    @Override
    public int hashCode() {
      return Objects.hashCode(name);
    }
  }
}
