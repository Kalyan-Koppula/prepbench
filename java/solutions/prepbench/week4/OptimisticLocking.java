package prepbench.week4;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import java.math.BigDecimal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Optimistic locking with {@code @Version}. Two requests read the same {@link Account}, both subtract from the
 * balance, both write back: without a version column the second write silently overwrites the first (lost
 * update). Make the second write fail with Spring's {@code ObjectOptimisticLockingFailureException}, then make
 * {@link AccountService#withdrawWithRetry} re-run the whole read-modify-write in a fresh transaction up to
 * {@link AccountService#MAX_ATTEMPTS} times when that happens.
 *
 * <p>Build: annotate {@link Account#version} with {@code @Version} (never set it yourself). In the service, run
 * each attempt through the {@link TransactionTemplate}: load, call {@code afterRead}, withdraw, save. The
 * conflict surfaces when the transaction commits, so catch the exception around the template call, not
 * inside it. Insufficient funds is a business error ({@link InsufficientFundsException}) and must not be
 * retried.
 *
 * <p>Interview angle: optimistic vs pessimistic locking, where the version check happens (UPDATE ... WHERE
 * version = ?), why retries need a new transaction and a re-read, and why you don't retry business failures.
 */
public final class OptimisticLocking {

  private OptimisticLocking() {}

  public static class InsufficientFundsException extends RuntimeException {
    public InsufficientFundsException(String message) {
      super(message);
    }
  }

  @Entity(name = "Account")
  @Table(name = "accounts")
  public static class Account {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 60)
    private String owner;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal balance;

    @Version private long version;

    protected Account() {}

    public Account(String owner, BigDecimal balance) {
      this.owner = owner;
      this.balance = balance;
    }

    public Long getId() {
      return id;
    }

    public String getOwner() {
      return owner;
    }

    public BigDecimal getBalance() {
      return balance;
    }

    public long getVersion() {
      return version;
    }

    public void withdraw(BigDecimal amount) {
      if (balance.compareTo(amount) < 0) {
        throw new InsufficientFundsException("balance " + balance + " < " + amount);
      }
      balance = balance.subtract(amount);
    }
  }

  public interface AccountRepository extends JpaRepository<Account, Long> {}

  @Service
  public static class AccountService {
    public static final int MAX_ATTEMPTS = 3;

    private final AccountRepository accounts;
    private final TransactionTemplate tx;

    public AccountService(AccountRepository accounts, PlatformTransactionManager txManager) {
      this.accounts = accounts;
      this.tx = new TransactionTemplate(txManager);
    }

    /** Withdraws in one transaction; retries from scratch on an optimistic-lock conflict. */
    public void withdrawWithRetry(long accountId, BigDecimal amount) {
      withdrawWithRetry(accountId, amount, () -> {});
    }

    /**
     * Same, with a hook that runs after the account is read and before it is written (the test uses it to
     * inject a concurrent writer; production code passes a no-op).
     *
     * @return number of attempts it took
     */
    public int withdrawWithRetry(long accountId, BigDecimal amount, Runnable afterRead) {
      for (int attempt = 1; ; attempt++) {
        try {
          tx.executeWithoutResult(
              status -> {
                Account account = accounts.findById(accountId).orElseThrow();
                afterRead.run();
                account.withdraw(amount);
                accounts.save(account);
              });
          return attempt;
        } catch (ObjectOptimisticLockingFailureException conflict) {
          if (attempt >= MAX_ATTEMPTS) {
            throw conflict;
          }
        }
      }
    }
  }
}
