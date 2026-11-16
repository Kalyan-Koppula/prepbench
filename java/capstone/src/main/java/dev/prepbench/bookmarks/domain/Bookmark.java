package dev.prepbench.bookmarks.domain;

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
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import org.hibernate.annotations.BatchSize;

@Entity
@Table(name = "bookmarks")
public class Bookmark {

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

  /**
   * Batch-fetched rather than fetch-joined: a fetch join of a collection cannot be paginated in SQL, so a page
   * of bookmarks is loaded with one query plus one IN-query for all their tags.
   */
  @ManyToMany(fetch = FetchType.LAZY)
  @JoinTable(
      name = "bookmark_tags",
      joinColumns = @JoinColumn(name = "bookmark_id"),
      inverseJoinColumns = @JoinColumn(name = "tag_id"))
  @BatchSize(size = 50)
  private Set<Tag> tags = new HashSet<>();

  protected Bookmark() {}

  public Bookmark(User owner, String url, String title) {
    this.owner = owner;
    this.url = url;
    this.title = title;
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

  public void update(String url, String title, Set<Tag> tags) {
    this.url = url;
    this.title = title;
    this.tags = new HashSet<>(tags);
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
