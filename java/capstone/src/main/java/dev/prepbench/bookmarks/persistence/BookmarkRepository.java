package dev.prepbench.bookmarks.persistence;

import dev.prepbench.bookmarks.domain.Bookmark;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface BookmarkRepository extends JpaRepository<Bookmark, Long> {

  /** Every lookup is scoped by owner: a bookmark that belongs to someone else is simply "not found". */
  Optional<Bookmark> findByIdAndOwnerId(Long id, Long ownerId);

  Page<Bookmark> findByOwnerId(Long ownerId, Pageable pageable);

  @Query(
      value = "select b from Bookmark b join b.tags t where b.owner.id = :ownerId and t.name = :tag",
      countQuery = "select count(b) from Bookmark b join b.tags t where b.owner.id = :ownerId and t.name = :tag")
  Page<Bookmark> findByOwnerIdAndTag(@Param("ownerId") Long ownerId, @Param("tag") String tag, Pageable pageable);
}
