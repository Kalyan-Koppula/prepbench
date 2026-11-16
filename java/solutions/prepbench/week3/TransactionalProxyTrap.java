package prepbench.week3;

import java.util.List;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.DataSourceTransactionManagerAutoConfiguration;
import org.springframework.boot.autoconfigure.jdbc.JdbcTemplateAutoConfiguration;
import org.springframework.boot.autoconfigure.transaction.TransactionAutoConfiguration;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.FilterType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * The {@code @Transactional} self-invocation trap. {@link AuditService#recordAll} loops over events and calls
 * its own {@code @Transactional} {@link AuditService#record} — through {@code this}, so the Spring proxy is
 * bypassed and no transaction is ever started: a poison event's insert is not rolled back, and the
 * {@code in_tx} column the method writes is {@code false}.
 *
 * <p>Fix it so each {@code record} call runs in its own transaction: split the transactional method into its
 * own bean (preferred) or inject the proxy back into the service ({@code @Lazy} self-injection). Then make the
 * checked {@link RejectedEventException} roll back too ({@code rollbackFor}): by default Spring only rolls
 * back on unchecked exceptions. Keep {@code recordAll}'s contract: it never throws, it counts rejections.
 *
 * <p>Interview angle: "Why didn't my @Transactional work?" Proxies, self-invocation, private/final methods,
 * checked-vs-unchecked rollback rules, and why {@code @Transactional} belongs on the service boundary.
 */
public final class TransactionalProxyTrap {

  private TransactionalProxyTrap() {}

  /** Checked: the event is well-formed but the business rule rejects it. */
  public static class RejectedEventException extends Exception {
    public RejectedEventException(String message) {
      super(message);
    }
  }

  /** The transactional unit of work lives in its own bean, so every call to it goes through the proxy. */
  @Service
  public static class AuditWriter {
    private final JdbcTemplate jdbc;

    public AuditWriter(JdbcTemplate jdbc) {
      this.jdbc = jdbc;
    }

    @Transactional(rollbackFor = RejectedEventException.class)
    public void record(String event) throws RejectedEventException {
      jdbc.update(
          "INSERT INTO audit_log(event, in_tx) VALUES (?, ?)",
          event,
          TransactionSynchronizationManager.isActualTransactionActive());
      if (event.startsWith("bad-")) {
        throw new IllegalStateException("poison event: " + event);
      }
      if (event.startsWith("reject-")) {
        throw new RejectedEventException("rejected event: " + event);
      }
    }
  }

  @Service
  public static class AuditService {
    private final AuditWriter writer;

    public AuditService(AuditWriter writer) {
      this.writer = writer;
    }

    /**
     * Records every event in its own transaction. Events whose insert fails (poison or rejected) are counted
     * and skipped; the others are committed.
     *
     * @return how many events were not recorded
     */
    public int recordAll(List<String> events) {
      int failed = 0;
      for (String event : events) {
        try {
          writer.record(event);
        } catch (IllegalStateException | RejectedEventException e) {
          failed++;
        }
      }
      return failed;
    }

    /** Still available for single events; delegates through the proxy. */
    public void record(String event) throws RejectedEventException {
      writer.record(event);
    }
  }

  /** Minimal context: embedded H2, JdbcTemplate, a transaction manager, and only this file's beans. */
  @Configuration
  @ImportAutoConfiguration({
    DataSourceAutoConfiguration.class,
    DataSourceTransactionManagerAutoConfiguration.class,
    JdbcTemplateAutoConfiguration.class,
    TransactionAutoConfiguration.class
  })
  @ComponentScan(
      basePackageClasses = TransactionalProxyTrap.class,
      excludeFilters =
          @ComponentScan.Filter(type = FilterType.REGEX, pattern = "prepbench\\.week3\\.(?!TransactionalProxyTrap\\$).*"))
  public static class Config {}
}
