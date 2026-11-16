package dev.prepbench.bookmarks.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.Objects;

@Entity
@Table(name = "tags")
public class Tag {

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

  /** Natural-key equality: a tag is its name. */
  @Override
  public boolean equals(Object o) {
    return this == o || (o instanceof Tag other && Objects.equals(name, other.getName()));
  }

  @Override
  public int hashCode() {
    return Objects.hashCode(name);
  }
}
