package dev.prepbench.bookmarks.persistence;

import static org.assertj.core.api.Assertions.assertThat;

import dev.prepbench.bookmarks.domain.Bookmark;
import dev.prepbench.bookmarks.domain.Tag;
import dev.prepbench.bookmarks.domain.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.test.context.ActiveProfiles;

/** JPA slice: Flyway schema + ddl-auto=validate, owner scoping and the tag-filter query. */
@DataJpaTest
@ActiveProfiles("test")
class BookmarkRepositoryTest {

  @Autowired TestEntityManager em;
  @Autowired BookmarkRepository bookmarks;

  private User ada;
  private User bob;

  @BeforeEach
  void seed() {
    ada = em.persist(new User("ada@example.com", "hash"));
    bob = em.persist(new User("bob@example.com", "hash"));
    Tag java = em.persist(new Tag("java"));
    Tag spring = em.persist(new Tag("spring"));
    Tag js = em.persist(new Tag("js"));

    persist(ada, "https://spring.io", "Spring", spring, java);
    persist(ada, "https://openjdk.org", "OpenJDK", java);
    persist(ada, "https://nodejs.org", "Node", js);
    persist(bob, "https://docs.oracle.com", "Oracle docs", java);
    em.flush();
    em.clear();
  }

  private void persist(User owner, String url, String title, Tag... tags) {
    Bookmark b = new Bookmark(owner, url, title);
    for (Tag t : tags) {
      b.getTags().add(t);
    }
    em.persist(b);
  }

  @Test
  void findByOwnerId_onlyReturnsTheOwnersBookmarks() {
    Page<Bookmark> page = bookmarks.findByOwnerId(ada.getId(), PageRequest.of(0, 10, Sort.by("title")));

    assertThat(page.getTotalElements()).isEqualTo(3);
    assertThat(page.getContent()).extracting(Bookmark::getTitle).containsExactly("Node", "OpenJDK", "Spring");
  }

  @Test
  void tagFilter_isScopedAndPaged() {
    Page<Bookmark> java = bookmarks.findByOwnerIdAndTag(ada.getId(), "java", PageRequest.of(0, 1, Sort.by("title")));

    assertThat(java.getTotalElements()).as("bob's java bookmark is excluded").isEqualTo(2);
    assertThat(java.getTotalPages()).isEqualTo(2);
    assertThat(java.getContent()).extracting(Bookmark::getTitle).containsExactly("OpenJDK");
    assertThat(java.getContent().get(0).getTags()).extracting(Tag::getName).containsExactly("java");
  }

  @Test
  void findByIdAndOwnerId_hidesOtherUsersBookmarks() {
    Long bobsId = bookmarks.findByOwnerId(bob.getId(), PageRequest.of(0, 1)).getContent().get(0).getId();

    assertThat(bookmarks.findByIdAndOwnerId(bobsId, bob.getId())).isPresent();
    assertThat(bookmarks.findByIdAndOwnerId(bobsId, ada.getId())).isEmpty();
  }
}
