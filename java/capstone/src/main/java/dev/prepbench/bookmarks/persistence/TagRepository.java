package dev.prepbench.bookmarks.persistence;

import dev.prepbench.bookmarks.domain.Tag;
import java.util.Collection;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface TagRepository extends JpaRepository<Tag, Long> {
  List<Tag> findByNameIn(Collection<String> names);
}
