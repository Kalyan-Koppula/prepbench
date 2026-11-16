package prepbench.week4;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/**
 * Spring Data JPA queries over the given {@link Ticket} entity. Every method in {@link TicketRepository} is a
 * placeholder {@code default} method; replace each with the real declaration: a derived query (just the
 * abstract method, named so Spring Data can parse it), {@code exists…By}/{@code count…By}, a JPQL
 * {@code @Query} with a {@code Pageable} (Spring Data derives the count query), an interface projection
 * ({@link TicketSummary}, selects only id and title), a {@code select new} record projection
 * ({@link AssigneeLoad}: open tickets per assignee, most-loaded first, ties by assignee) and a
 * {@code @Modifying} bulk update that returns the affected row count and clears the persistence context so
 * entities loaded earlier are not stale.
 *
 * <p>Interview angle: what Spring Data generates from a method name and where that stops being readable,
 * paging vs {@code findAll().stream()}, projections to avoid loading whole entities, and why a bulk JPQL
 * update bypasses the first-level cache.
 */
public final class RepositoryQueries {

  private RepositoryQueries() {}

  public enum Status {
    OPEN,
    IN_PROGRESS,
    DONE
  }

  @Entity(name = "Ticket") // nested class: without a name Hibernate would call it RepositoryQueries$Ticket
  @Table(name = "tickets")
  public static class Ticket {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Status status;

    @Column(nullable = false)
    private int priority;

    @Column(nullable = false, length = 60)
    private String assignee;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Ticket() {}

    public Ticket(String title, Status status, int priority, String assignee, Instant createdAt) {
      this.title = title;
      this.status = status;
      this.priority = priority;
      this.assignee = assignee;
      this.createdAt = createdAt;
    }

    public Long getId() {
      return id;
    }

    public String getTitle() {
      return title;
    }

    public Status getStatus() {
      return status;
    }

    public int getPriority() {
      return priority;
    }

    public String getAssignee() {
      return assignee;
    }

    public Instant getCreatedAt() {
      return createdAt;
    }
  }

  /** Interface projection: Spring Data selects only these columns. */
  public interface TicketSummary {
    Long getId();

    String getTitle();
  }

  /** Record used with a JPQL {@code select new} constructor expression. */
  public record AssigneeLoad(String assignee, long open) {}

  public interface TicketRepository extends JpaRepository<Ticket, Long> {

    List<Ticket> findByStatusAndAssigneeOrderByPriorityDesc(Status status, String assignee);

    List<Ticket> findByTitleContainingIgnoreCase(String fragment);

    boolean existsByAssigneeAndStatus(String assignee, Status status);

    long countByStatus(Status status);

    @Query("select t from Ticket t where t.status = prepbench.week4.RepositoryQueries$Status.OPEN and t.priority >= :minPriority")
    Page<Ticket> findOpenAtLeast(@Param("minPriority") int minPriority, Pageable pageable);

    List<TicketSummary> findSummariesByStatusOrderByCreatedAtAsc(Status status);

    @Query(
        """
        select new prepbench.week4.RepositoryQueries$AssigneeLoad(t.assignee, count(t))
        from Ticket t where t.status = prepbench.week4.RepositoryQueries$Status.OPEN
        group by t.assignee order by count(t) desc, t.assignee asc
        """)
    List<AssigneeLoad> openLoadByAssignee();

    @Modifying(clearAutomatically = true)
    @Query("update Ticket t set t.status = prepbench.week4.RepositoryQueries$Status.DONE where t.assignee = :assignee and t.status <> prepbench.week4.RepositoryQueries$Status.DONE")
    int closeAllFor(@Param("assignee") String assignee);
  }
}
