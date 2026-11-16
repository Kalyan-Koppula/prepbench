package prepbench.week4;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.persistence.EntityManagerFactory;
import java.lang.reflect.Method;
import java.util.List;
import org.hibernate.SessionFactory;
import org.hibernate.stat.Statistics;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.boot.test.autoconfigure.orm.jpa.TestEntityManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.core.annotation.AnnotatedElementUtils;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.orm.jpa.persistenceunit.ManagedClassNameFilter;
import org.springframework.transaction.annotation.Transactional;
import prepbench.week4.NPlusOneFix.Department;
import prepbench.week4.NPlusOneFix.Employee;
import prepbench.week4.NPlusOneFix.ReportService;

@DataJpaTest(
    properties = {
      "spring.flyway.enabled=false",
      "spring.jpa.properties.hibernate.generate_statistics=true"
    })
class NPlusOneFixTest {

  @Configuration
  @EntityScan(basePackageClasses = NPlusOneFix.class)
  @EnableJpaRepositories(
      basePackageClasses = NPlusOneFix.class,
      considerNestedRepositories = true,
      excludeFilters = @ComponentScan.Filter(type = FilterType.REGEX, pattern = "prepbench\\.week4\\.(?!NPlusOneFix\\$).*"))
  @Import(ReportService.class)
  static class Ctx {
    @Bean
    ManagedClassNameFilter onlyThisExercise() {
      return className -> className.startsWith(NPlusOneFix.class.getName() + "$");
    }
  }

  @Autowired TestEntityManager em;
  @Autowired EntityManagerFactory emf;
  @Autowired ReportService service;

  private Statistics stats;

  @BeforeEach
  void seed() {
    Department eng = em.persist(new Department("Engineering"));
    Department ops = em.persist(new Department("Operations"));
    Department fin = em.persist(new Department("Finance"));
    for (var e :
        List.of(
            new Employee("Zoe", eng),
            new Employee("Ada", eng),
            new Employee("Bob", ops),
            new Employee("Cy", fin),
            new Employee("Dee", ops),
            new Employee("Eve", eng))) {
      em.persist(e);
    }
    em.flush();
    em.clear();
    stats = emf.unwrap(SessionFactory.class).getStatistics();
    stats.clear();
  }

  @Test
  void rosterIsCorrect() {
    assertThat(service.roster())
        .containsExactly(
            "Ada (Engineering)",
            "Bob (Operations)",
            "Cy (Finance)",
            "Dee (Operations)",
            "Eve (Engineering)",
            "Zoe (Engineering)");
  }

  @Test
  void rosterUsesAtMostTwoStatements() {
    service.roster();

    long statements = stats.getPrepareStatementCount();
    assertThat(statements)
        .as("1 employees query + up to 1 more; N+1 would be 1 + number of departments")
        .isLessThanOrEqualTo(2);
    assertThat(stats.getEntityLoadCount()).isGreaterThanOrEqualTo(6);
  }

  @Test
  void rosterRunsInAReadOnlyTransaction() throws Exception {
    Method roster = ReportService.class.getMethod("roster");
    Transactional tx = AnnotatedElementUtils.findMergedAnnotation(roster, Transactional.class);

    assertThat(tx).as("@Transactional on roster()").isNotNull();
    assertThat(tx.readOnly()).isTrue();
  }
}
