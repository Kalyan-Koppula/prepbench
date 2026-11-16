package prepbench.week4;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.math.BigDecimal;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.domain.EntityScan;
import org.springframework.boot.test.autoconfigure.orm.jpa.DataJpaTest;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.FilterType;
import org.springframework.context.annotation.Import;
import org.springframework.data.jpa.repository.config.EnableJpaRepositories;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.orm.jpa.persistenceunit.ManagedClassNameFilter;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import prepbench.week4.OptimisticLocking.Account;
import prepbench.week4.OptimisticLocking.AccountRepository;
import prepbench.week4.OptimisticLocking.AccountService;
import prepbench.week4.OptimisticLocking.InsufficientFundsException;

@DataJpaTest(properties = "spring.flyway.enabled=false")
@Transactional(propagation = Propagation.NOT_SUPPORTED) // real commits: conflicts only show up at commit time
class OptimisticLockingTest {

  @Configuration
  @EntityScan(basePackageClasses = OptimisticLocking.class)
  @EnableJpaRepositories(
      basePackageClasses = OptimisticLocking.class,
      considerNestedRepositories = true,
      excludeFilters = @ComponentScan.Filter(type = FilterType.REGEX, pattern = "prepbench\\.week4\\.(?!OptimisticLocking\\$).*"))
  @Import(AccountService.class)
  static class Ctx {
    @Bean
    ManagedClassNameFilter onlyThisExercise() {
      return className -> className.startsWith(OptimisticLocking.class.getName() + "$");
    }
  }

  @Autowired AccountRepository accounts;
  @Autowired AccountService service;
  @Autowired PlatformTransactionManager txManager;

  private long id;

  @BeforeEach
  void seed() {
    accounts.deleteAll();
    id = accounts.save(new Account("ada", new BigDecimal("100.00"))).getId();
  }

  /** A second writer in its own transaction (REQUIRES_NEW), as another request thread would be. */
  private void concurrentWithdraw(BigDecimal amount) {
    TransactionTemplate other = new TransactionTemplate(txManager);
    other.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
    other.executeWithoutResult(
            status -> {
              Account a = accounts.findById(id).orElseThrow();
              a.withdraw(amount);
              accounts.save(a);
            });
  }

  @Test
  void versionStartsAtZero_andIncrementsPerCommittedUpdate() {
    assertThat(accounts.findById(id).orElseThrow().getVersion()).isZero();

    concurrentWithdraw(new BigDecimal("10.00"));
    concurrentWithdraw(new BigDecimal("10.00"));

    Account a = accounts.findById(id).orElseThrow();
    assertThat(a.getVersion()).isEqualTo(2);
    assertThat(a.getBalance()).isEqualByComparingTo("80.00");
  }

  @Test
  void staleWriteFails_insteadOfLosingTheOtherUpdate() {
    Account stale = accounts.findById(id).orElseThrow(); // detached copy, version 0
    concurrentWithdraw(new BigDecimal("30.00")); // someone else commits first

    stale.withdraw(new BigDecimal("50.00"));
    assertThatThrownBy(() -> accounts.saveAndFlush(stale)).isInstanceOf(ObjectOptimisticLockingFailureException.class);

    assertThat(accounts.findById(id).orElseThrow().getBalance()).isEqualByComparingTo("70.00");
  }

  @Test
  void withdrawWithRetry_rereadsAndSucceedsAfterAConflict() {
    AtomicInteger reads = new AtomicInteger();
    Runnable conflictOnFirstAttempt =
        () -> {
          if (reads.incrementAndGet() == 1) {
            concurrentWithdraw(new BigDecimal("30.00"));
          }
        };

    int attempts = service.withdrawWithRetry(id, new BigDecimal("50.00"), conflictOnFirstAttempt);

    assertThat(attempts).isEqualTo(2);
    Account a = accounts.findById(id).orElseThrow();
    assertThat(a.getBalance()).as("both withdrawals applied: 100 - 30 - 50").isEqualByComparingTo("20.00");
    assertThat(a.getVersion()).isEqualTo(2);
  }

  @Test
  void withdrawWithRetry_givesUpAfterMaxAttempts() {
    Runnable alwaysConflict = () -> concurrentWithdraw(new BigDecimal("1.00"));

    assertThatThrownBy(() -> service.withdrawWithRetry(id, new BigDecimal("5.00"), alwaysConflict))
        .isInstanceOf(ObjectOptimisticLockingFailureException.class);
    assertThat(accounts.findById(id).orElseThrow().getBalance())
        .as("only the %d concurrent 1.00 withdrawals landed", AccountService.MAX_ATTEMPTS)
        .isEqualByComparingTo("97.00");
  }

  @Test
  void insufficientFunds_isNotRetried() {
    AtomicInteger reads = new AtomicInteger();

    assertThatThrownBy(() -> service.withdrawWithRetry(id, new BigDecimal("500.00"), reads::incrementAndGet))
        .isInstanceOf(InsufficientFundsException.class);
    assertThat(reads).hasValue(1);
    assertThat(accounts.findById(id).orElseThrow().getBalance()).isEqualByComparingTo("100.00");
  }
}
