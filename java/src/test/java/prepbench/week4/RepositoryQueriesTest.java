package prepbench.week4;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.FilterType;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.orm.jpa.persistenceunit.ManagedClassNameFilter;
import prepbench.week4.RepositoryQueries.AssigneeLoad;
import prepbench.week4.RepositoryQueries.Status;
import prepbench.week4.RepositoryQueries.Ticket;
import prepbench.week4.RepositoryQueries.TicketRepository;
import prepbench.week4.RepositoryQueries.TicketSummary;

@DataJpaTest(properties = "spring.flyway.enabled=false")
class RepositoryQueriesTest {

  @Configuration
  @EntityScan(basePackageClasses = RepositoryQueries.class)
  @EnableJpaRepositories(
      basePackageClasses = RepositoryQueries.class,
      considerNestedRepositories = true,
      excludeFilters = @ComponentScan.Filter(type = FilterType.REGEX, pattern = "prepbench\\.week4\\.(?!RepositoryQueries\\$).*"))
  static class Ctx {
    @Bean
    ManagedClassNameFilter onlyThisExercise() {
      return className -> className.startsWith(RepositoryQueries.class.getName() + "$");
    }
  }

  @Autowired TicketRepository repo;

  private static final Instant T0 = Instant.parse("2024-01-01T00:00:00Z");

  private Ticket t(String title, Status status, int priority, String assignee, int day) {
    return new Ticket(title, status, priority, assignee, T0.plusSeconds(day * 86_400L));
  }

  @BeforeEach
  void seed() {
    repo.saveAll(
        List.of(
            t("Login page broken", Status.OPEN, 5, "ada", 1),
            t("Slow search", Status.OPEN, 3, "ada", 2),
            t("Typo in footer", Status.OPEN, 1, "bob", 3),
            t("Payment retries", Status.IN_PROGRESS, 4, "bob", 4),
            t("Old login bug", Status.DONE, 2, "ada", 5),
            t("Docs refresh", Status.DONE, 1, "cy", 6)));
  }

  @Test
  void derivedQueries() {
    assertThat(repo.findByStatusAndAssigneeOrderByPriorityDesc(Status.OPEN, "ada"))
        .extracting(Ticket::getTitle)
        .containsExactly("Login page broken", "Slow search");
    assertThat(repo.findByTitleContainingIgnoreCase("LOGIN"))
        .extracting(Ticket::getTitle)
        .containsExactlyInAnyOrder("Login page broken", "Old login bug");
  }

  @Test
  void existsAndCount() {
    assertThat(repo.existsByAssigneeAndStatus("bob", Status.IN_PROGRESS)).isTrue();
    assertThat(repo.existsByAssigneeAndStatus("cy", Status.OPEN)).isFalse();
    assertThat(repo.countByStatus(Status.OPEN)).isEqualTo(3);
    assertThat(repo.countByStatus(Status.DONE)).isEqualTo(2);
  }

  @Test
  void jpqlWithPagination() {
    Page<Ticket> first = repo.findOpenAtLeast(1, PageRequest.of(0, 2, Sort.by("priority").descending()));

    assertThat(first.getTotalElements()).isEqualTo(3);
    assertThat(first.getTotalPages()).isEqualTo(2);
    assertThat(first.getContent()).extracting(Ticket::getPriority).containsExactly(5, 3);

    Page<Ticket> second = repo.findOpenAtLeast(1, PageRequest.of(1, 2, Sort.by("priority").descending()));
    assertThat(second.getContent()).extracting(Ticket::getTitle).containsExactly("Typo in footer");
    assertThat(repo.findOpenAtLeast(4, PageRequest.of(0, 10)).getTotalElements()).isEqualTo(1);
  }

  @Test
  void interfaceProjection_selectsOnlyWhatItNeeds() {
    List<TicketSummary> done = repo.findSummariesByStatusOrderByCreatedAtAsc(Status.DONE);

    assertThat(done).extracting(TicketSummary::getTitle).containsExactly("Old login bug", "Docs refresh");
    assertThat(done.get(0).getId()).isNotNull();
    assertThat(done.get(0)).isNotInstanceOf(Ticket.class);
  }

  @Test
  void recordProjection_groupsOpenTicketsByAssignee() {
    assertThat(repo.openLoadByAssignee())
        .containsExactly(new AssigneeLoad("ada", 2), new AssigneeLoad("bob", 1));
  }

  @Test
  void bulkUpdate_returnsCount_andDoesNotLeaveStaleEntities() {
    Ticket loaded = repo.findByStatusAndAssigneeOrderByPriorityDesc(Status.OPEN, "ada").get(0);
    assertThat(loaded.getStatus()).isEqualTo(Status.OPEN);

    int closed = repo.closeAllFor("ada");

    assertThat(closed).isEqualTo(2);
    assertThat(repo.countByStatus(Status.DONE)).isEqualTo(4);
    assertThat(repo.findById(loaded.getId()).orElseThrow().getStatus())
        .as("persistence context must be cleared after the bulk update")
        .isEqualTo(Status.DONE);
  }
}
